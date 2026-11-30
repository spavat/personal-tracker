import type { NodeType } from "@personal-tracker/shared/link";

import { Inject, Injectable } from "@nestjs/common";
import { type AnyColumn, and, asc, eq, inArray } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { viewerIsOwner } from "../common/request-context.js";
import { contains } from "../database/contains.query.js";
import { DRIZZLE } from "../database/database.tokens.js";
import { Drizzle } from "../database/drizzle.js";
import { coreLink, coreNode } from "../database/schema.js";
import { nodeIsPublic, nodeParentId, nodeSubtitle } from "./links.query.js";

const SEARCH_LIMIT = 50;

// the other end of a link
const other = alias(coreNode, "other");

export type SaveLinkRow = {
	id?: string;
	toNodeId: string;
	label: string;
	detail: string | null;
	createdAt?: Date;
};

function nodeRef(node: typeof coreNode | typeof other) {
	return {
		id: node.id,
		type: node.type,
		label: node.label,
		subtitle: nodeSubtitle(node.id, node.type),
		parentId: nodeParentId(node.id, node.type),
	};
}

// The directed links between two nodes (core_link), whatever the nodes stand for
@Injectable()
export class LinksRepository {
	constructor(@Inject(DRIZZLE) private readonly db: Drizzle) {}

	// Every read hides the private nodes from a visitor
	private visible(id: AnyColumn | string) {
		return viewerIsOwner() ? undefined : nodeIsPublic(id);
	}

	searchNodes({ q, type }: { q?: string; type?: NodeType }) {
		return this.db
			.select(nodeRef(coreNode))
			.from(coreNode)
			.where(and(type ? eq(coreNode.type, type) : undefined, q ? contains(coreNode.label, q) : undefined))
			.orderBy(asc(coreNode.label))
			.limit(SEARCH_LIMIT);
	}

	async nodeExists(id: string) {
		const [node] = await this.db
			.select({ id: coreNode.id })
			.from(coreNode)
			.where(and(eq(coreNode.id, id), this.visible(id)));
		return Boolean(node);
	}

	// the ids among these that are nodes
	async findNodeIds(ids: string[]) {
		if (!ids.length) return [];
		const rows = await this.db.select({ id: coreNode.id }).from(coreNode).where(inArray(coreNode.id, ids));
		return rows.map(({ id }) => id);
	}

	// sorted by label, then by the other end's label
	private findLinks(direction: "outgoing" | "incoming", nodeId: string) {
		const [self, otherEnd] =
			direction === "outgoing"
				? [coreLink.fromNodeId, coreLink.toNodeId]
				: [coreLink.toNodeId, coreLink.fromNodeId];
		return this.db
			.select({ id: coreLink.id, label: coreLink.label, detail: coreLink.detail, node: nodeRef(other) })
			.from(coreLink)
			.innerJoin(other, eq(other.id, otherEnd))
			.where(and(eq(self, nodeId), this.visible(other.id)))
			.orderBy(asc(coreLink.label), asc(other.label));
	}

	findOutgoing(nodeId: string) {
		return this.findLinks("outgoing", nodeId);
	}

	findIncoming(nodeId: string) {
		return this.findLinks("incoming", nodeId);
	}

	// the outgoing links' ids and creation dates, kept by a save
	findOutgoingIds(nodeId: string) {
		return this.db
			.select({ id: coreLink.id, createdAt: coreLink.createdAt })
			.from(coreLink)
			.where(eq(coreLink.fromNodeId, nodeId));
	}

	// Replaces the outgoing links: all deleted, then the rows inserted (a kept link with its id and creation date).
	// Deleting first lets two links swap their targets without hitting the (from, to) unique key.
	replaceOutgoing(nodeId: string, links: SaveLinkRow[]) {
		return this.db.transaction(async (tx) => {
			await tx.delete(coreLink).where(eq(coreLink.fromNodeId, nodeId));
			if (links.length) {
				await tx.insert(coreLink).values(links.map((link) => ({ ...link, fromNodeId: nodeId })));
			}
		});
	}

	// The labels already given, each once, alphabetically
	async findLabels() {
		const rows = await this.db
			.selectDistinct({ label: coreLink.label })
			.from(coreLink)
			.orderBy(asc(coreLink.label));
		return rows.map(({ label }) => label);
	}
}
