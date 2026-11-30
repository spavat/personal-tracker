import type { NodeSearchQuerystringRequest, SaveNodeLinksBody } from "@personal-tracker/shared/link";

import { Injectable, Logger } from "@nestjs/common";

import { BadRequestError, NotFoundError } from "../common/errors.js";
import { LinksRepository } from "./links.repository.js";

const hasDuplicates = (values: string[]) => new Set(values).size !== values.length;

@Injectable()
export class LinksService {
	private readonly logger = new Logger(LinksService.name);

	constructor(private readonly repo: LinksRepository) {}

	searchNodes(query: NodeSearchQuerystringRequest) {
		this.logger.log("searchNodes");
		return this.repo.searchNodes(query);
	}

	// 404 for an unknown node, or a private one for a visitor
	async findNodeLinks(nodeId: string) {
		this.logger.log("findNodeLinks");
		await this.checkNode(nodeId);
		const [outgoing, incoming] = await Promise.all([
			this.repo.findOutgoing(nodeId),
			this.repo.findIncoming(nodeId),
		]);
		return { outgoing, incoming };
	}

	// Replaces the node's outgoing links (spec: PUT /nodes/:id/links) and answers them
	async saveNodeLinks(nodeId: string, { links }: SaveNodeLinksBody) {
		this.logger.log("saveNodeLinks");
		await this.checkNode(nodeId);
		const targetIds = links.map(({ toNodeId }) => toNodeId);
		if (targetIds.includes(nodeId)) {
			throw new BadRequestError("link.self", "a node can't link to itself");
		}
		const linkIds = links.flatMap(({ id }) => (id ? [id] : []));
		if (hasDuplicates(targetIds) || hasDuplicates(linkIds)) {
			throw new BadRequestError("duplicate_items", "a target or a link is twice", { resource: "link" });
		}
		const [nodeIds, outgoing] = await Promise.all([
			this.repo.findNodeIds(targetIds),
			this.repo.findOutgoingIds(nodeId),
		]);
		if (targetIds.some((id) => !nodeIds.includes(id))) {
			throw new BadRequestError("invalid_reference", "unknown target node", { resource: "node" });
		}
		const createdAt = new Map(outgoing.map((link) => [link.id, link.createdAt]));
		if (linkIds.some((id) => !createdAt.has(id))) {
			throw new BadRequestError("invalid_reference", "not an outgoing link of the node", { resource: "link" });
		}
		await this.repo.replaceOutgoing(
			nodeId,
			links.map((link) => (link.id ? { ...link, createdAt: createdAt.get(link.id) } : link)),
		);
		return this.repo.findOutgoing(nodeId);
	}

	listLabels() {
		this.logger.log("listLabels");
		return this.repo.findLabels();
	}

	private async checkNode(nodeId: string) {
		if (!(await this.repo.nodeExists(nodeId))) {
			throw new NotFoundError("node");
		}
	}
}
