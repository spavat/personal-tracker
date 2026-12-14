import type { ExternalIds, ExternalSource } from "@personal-tracker/shared/common";

import { type AnyColumn, and, eq, exists, ne, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import type { Drizzle } from "./drizzle.js";

import {
	coreEntity,
	coreEntityGroup,
	coreEntityOrganization,
	coreEntityPerson,
	coreEntityUnknown,
	coreEntityWork,
	coreExternalId,
	coreLink,
	coreNode,
} from "./schema.js";

export type Tx = Parameters<Parameters<Drizzle["transaction"]>[0]>[0];
export type NodeType = (typeof coreNode.$inferInsert)["type"];
export type EntityKind = (typeof coreEntity.$inferInsert)["kind"];
export type EntityWorkMedium = (typeof coreEntityWork.$inferSelect)["medium"];

const ENTITY_SUBTYPE_TABLE = {
	person: coreEntityPerson,
	group: coreEntityGroup,
	organization: coreEntityOrganization,
	work: coreEntityWork,
	unknown: coreEntityUnknown,
} as const;

// The subtype row of an entity: a work keeps its medium, the other kinds have no field set at creation
function insertEntitySubtype(tx: Tx, id: string, kind: EntityKind, medium: EntityWorkMedium = null) {
	return kind === "work"
		? tx.insert(coreEntityWork).values({ id, medium })
		: tx.insert(ENTITY_SUBTYPE_TABLE[kind]).values({ id });
}

// Every linkable row is created with its node, in the caller's transaction, with the same id.
export async function createNode(tx: Tx, { type, label, id }: { type: NodeType; label: string; id?: string }) {
	const [node] = await tx.insert(coreNode).values({ id, type, label }).returning({ id: coreNode.id });
	return node.id;
}

export function renameNode(tx: Tx | Drizzle, id: string, label: string) {
	return tx.update(coreNode).set({ label }).where(eq(coreNode.id, id));
}

// Node + entity + the subtype row of its kind. `id` keeps a chosen uuid (a portrait uploaded beforehand).
export async function createEntity(
	tx: Tx,
	{
		kind,
		name,
		sortName = null,
		realName = null,
		pictureKey = null,
		noPicture = false,
		urls = [],
		medium = null,
		id,
	}: {
		kind: EntityKind;
		name: string;
		sortName?: string | null;
		realName?: string | null;
		pictureKey?: string | null;
		noPicture?: boolean;
		urls?: string[];
		// a work's medium, ignored for another kind
		medium?: EntityWorkMedium;
		id?: string;
	},
) {
	const entityId = await createNode(tx, { type: "entity", label: name, id });
	const [entity] = await tx
		.insert(coreEntity)
		.values({ id: entityId, kind, name, sortName, realName, pictureKey, noPicture, urls })
		.returning({
			id: coreEntity.id,
			kind: coreEntity.kind,
			name: coreEntity.name,
			sortName: coreEntity.sortName,
			realName: coreEntity.realName,
			pictureKey: coreEntity.pictureKey,
			noPicture: coreEntity.noPicture,
			urls: coreEntity.urls,
		});
	await insertEntitySubtype(tx, entityId, kind, medium);
	return { ...entity, medium: kind === "work" ? medium : null };
}

// Moves an entity to another kind: its subtype row (and the fields specific to its former kind) is replaced. The
// credits point to the entity, not to its kind: they stay.
export async function changeEntityKind(
	tx: Tx,
	id: string,
	from: EntityKind,
	to: EntityKind,
	medium: EntityWorkMedium = null,
) {
	// the subtype row references (id, kind): it goes before the kind changes
	await tx.delete(ENTITY_SUBTYPE_TABLE[from]).where(eq(ENTITY_SUBTYPE_TABLE[from].id, id));
	await tx.update(coreEntity).set({ kind: to }).where(eq(coreEntity.id, id));
	await insertEntitySubtype(tx, id, to, medium);
}

type ExternalIdRow = { source: ExternalSource; externalId: string };

// The rows of a node's external ids, as `{ openLibrary: "OL…" }`
export function toExternalIds(rows: ExternalIdRow[]): ExternalIds {
	return Object.fromEntries(rows.map(({ source, externalId }) => [source, externalId]));
}

// a node's ids by source: the ExternalIds of a book or entity, the storeIds of a game
type ExternalIdsBySource = Partial<Record<ExternalSource, string>>;

function toRows(externalIds: ExternalIdsBySource) {
	return Object.entries(externalIds).flatMap(([source, externalId]) =>
		externalId ? [{ source: source as ExternalSource, externalId }] : [],
	);
}

// The write failed because one of its external ids was saved on another node meanwhile (UNIQUE (source,
// external_id)): Drizzle wraps the Postgres error in `cause`
export function isExternalIdTaken(error: unknown) {
	const cause =
		error instanceof Error ? (error.cause as { code?: string; constraint?: string } | undefined) : undefined;
	return cause?.code === "23505" && cause.constraint === "external_id_source_external_id_key";
}

// Replaces all the external ids of a node
export async function setExternalIds(tx: Tx, nodeId: string, externalIds: ExternalIdsBySource) {
	await tx.delete(coreExternalId).where(eq(coreExternalId.nodeId, nodeId));
	const rows = toRows(externalIds);
	if (rows.length) {
		await tx.insert(coreExternalId).values(rows.map((row) => ({ ...row, nodeId })));
	}
}

// The node has a link, either way: Postgres refuses to delete it (core.link restricts), so a cleanup skips it
export function hasLinks(tx: Tx, nodeId: AnyColumn | string) {
	return exists(
		tx
			.select({ id: coreLink.id })
			.from(coreLink)
			.where(or(eq(coreLink.fromNodeId, nodeId), eq(coreLink.toNodeId, nodeId))),
	);
}

// A merge: the links of a node, both ways, go to another one. A link the other one already has (same pair), or that
// would join it to itself, is dropped.
export async function moveNodeLinks(tx: Tx, fromId: string, toId: string) {
	const kept = alias(coreLink, "kept");
	await tx.delete(coreLink).where(
		and(
			eq(coreLink.fromNodeId, fromId),
			or(
				eq(coreLink.toNodeId, toId),
				exists(
					tx
						.select({ id: kept.id })
						.from(kept)
						.where(and(eq(kept.fromNodeId, toId), eq(kept.toNodeId, coreLink.toNodeId))),
				),
			),
		),
	);
	await tx.delete(coreLink).where(
		and(
			eq(coreLink.toNodeId, fromId),
			or(
				eq(coreLink.fromNodeId, toId),
				exists(
					tx
						.select({ id: kept.id })
						.from(kept)
						.where(and(eq(kept.toNodeId, toId), eq(kept.fromNodeId, coreLink.fromNodeId))),
				),
			),
		),
	);
	await tx.update(coreLink).set({ fromNodeId: toId }).where(eq(coreLink.fromNodeId, fromId));
	await tx.update(coreLink).set({ toNodeId: toId }).where(eq(coreLink.toNodeId, fromId));
}

// The first of these external ids already held by another node than `nodeId` (none: a node to create)
export async function findTakenExternalId(db: Tx | Drizzle, externalIds: ExternalIdsBySource, nodeId?: string) {
	const rows = toRows(externalIds);
	if (!rows.length) {
		return undefined;
	}
	const [taken] = await db
		.select({ source: coreExternalId.source, externalId: coreExternalId.externalId })
		.from(coreExternalId)
		.where(
			and(
				or(
					...rows.map(({ source, externalId }) =>
						and(eq(coreExternalId.source, source), eq(coreExternalId.externalId, externalId)),
					),
				),
				nodeId ? ne(coreExternalId.nodeId, nodeId) : undefined,
			),
		)
		.limit(1);
	return taken as ExternalIdRow | undefined;
}
