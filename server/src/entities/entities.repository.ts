import type { ExternalIds, ExternalSource } from "@personal-tracker/shared/common";
import type { EntityCompletionList, EntityKind } from "@personal-tracker/shared/entity";

import { Inject, Injectable } from "@nestjs/common";
import { and, asc, eq, isNull, ne, notInArray, or, sql } from "drizzle-orm";

import { contains } from "../database/contains.query.js";
import { DRIZZLE } from "../database/database.tokens.js";
import { Drizzle } from "../database/drizzle.js";
import {
	changeEntityKind,
	createEntity,
	type EntityWorkMedium,
	findTakenExternalId,
	moveNodeLinks,
	renameNode,
	setExternalIds,
	toExternalIds,
	type Tx,
} from "../database/node.query.js";
import { coreEntity, coreEntityWork, coreExternalId, coreNode } from "../database/schema.js";

// the columns of core_entity, returned by its writes
const ENTITY_ROW_COLUMNS = {
	id: coreEntity.id,
	kind: coreEntity.kind,
	name: coreEntity.name,
	sortName: coreEntity.sortName,
	realName: coreEntity.realName,
	pictureKey: coreEntity.pictureKey,
	noPicture: coreEntity.noPicture,
	urls: coreEntity.urls,
};
// with a work's medium: the reads left join core_entity_work
const ENTITY_COLUMNS = { ...ENTITY_ROW_COLUMNS, medium: coreEntityWork.medium };

export type EntityFields = {
	id: string;
	kind: EntityKind;
	name: string;
	sortName: string | null;
	realName: string | null;
	pictureKey: string | null;
	noPicture: boolean;
	urls: string[];
	// a work's medium, null for another kind
	medium: EntityWorkMedium;
	// left out = unchanged
	externalIds?: ExternalIds;
};

// People, groups, organizations and works (core_entity), credited by the books, the shows, the programs…
@Injectable()
export class EntitiesRepository {
	constructor(@Inject(DRIZZLE) private readonly db: Drizzle) {}

	findAll({ kind, search }: { kind?: EntityKind; search?: string }) {
		return this.db
			.select(ENTITY_COLUMNS)
			.from(coreEntity)
			.leftJoin(coreEntityWork, eq(coreEntityWork.id, coreEntity.id))
			.where(
				and(
					kind ? eq(coreEntity.kind, kind) : undefined,
					search ? or(contains(coreEntity.name, search), contains(coreEntity.realName, search)) : undefined,
				),
			)
			.orderBy(asc(sql`coalesce(${coreEntity.sortName}, ${coreEntity.name})`));
	}

	// The entities to complete (kind `unknown`, or another kind without portrait), by name, with their external ids
	async findForCompletion(list: EntityCompletionList) {
		const rows = await this.db
			.select({
				...ENTITY_COLUMNS,
				externalIds: sql<{ source: ExternalSource; externalId: string }[]>`coalesce(
					(select json_agg(json_build_object('source', ${coreExternalId.source}, 'externalId', ${coreExternalId.externalId}))
					from ${coreExternalId} where ${coreExternalId.nodeId} = ${coreEntity.id}),
					'[]'::json)`,
			})
			.from(coreEntity)
			.leftJoin(coreEntityWork, eq(coreEntityWork.id, coreEntity.id))
			.where(
				list === "unknown"
					? eq(coreEntity.kind, "unknown")
					: and(
							ne(coreEntity.kind, "unknown"),
							isNull(coreEntity.pictureKey),
							eq(coreEntity.noPicture, false),
						),
			)
			.orderBy(asc(sql`coalesce(${coreEntity.sortName}, ${coreEntity.name})`));
		return rows.map((row) => ({ ...row, externalIds: toExternalIds(row.externalIds) }));
	}

	async findExternalIds(id: string) {
		const rows = await this.db
			.select({ source: coreExternalId.source, externalId: coreExternalId.externalId })
			.from(coreExternalId)
			.where(eq(coreExternalId.nodeId, id));
		return toExternalIds(rows);
	}

	// The first of these external ids held by another node than this entity
	findTakenExternalId(externalIds: ExternalIds, entityId?: string) {
		return findTakenExternalId(this.db, externalIds, entityId);
	}

	// The entities of this kind named exactly like one of these names, case and accents ignored, each with the
	// names it matches ("Émile Zola" and "Emile Zola" both match the entity "Émile Zola")
	findByNames(names: string[], kind: EntityKind) {
		if (!names.length) {
			return Promise.resolve([]);
		}
		const key = (value: unknown) => sql`unaccent(lower(${value}))`;
		const entityKey = key(coreEntity.name);
		return this.db
			.select({
				id: coreEntity.id,
				names: sql<string[]>`array_remove(array[${sql.join(
					names.map((name) => sql`case when ${entityKey} = ${key(name)} then ${name}::text end`),
					sql`, `,
				)}], null)`,
			})
			.from(coreEntity)
			.where(
				and(
					eq(coreEntity.kind, kind),
					sql`${entityKey} in (${sql.join(
						names.map((name) => key(name)),
						sql`, `,
					)})`,
				),
			);
	}

	async findById(id: string) {
		const [entity] = await this.db
			.select(ENTITY_COLUMNS)
			.from(coreEntity)
			.leftJoin(coreEntityWork, eq(coreEntityWork.id, coreEntity.id))
			.where(eq(coreEntity.id, id));
		return entity;
	}

	runInTransaction<T>(fn: (tx: Tx) => Promise<T>) {
		return this.db.transaction(fn);
	}

	// A merge, once the credits are moved: `keep` gets the links of `remove` (see moveNodeLinks), its external ids for
	// the sources it lacks, its sort name, real name and portrait when it has none (no portrait to be found when either had none to be found), and the URLs it lacks; `remove` is
	// deleted (its node, cascading)
	async absorb(tx: Tx, keep: EntityFields, remove: EntityFields) {
		await moveNodeLinks(tx, remove.id, keep.id);
		await tx
			.update(coreExternalId)
			.set({ nodeId: keep.id })
			.where(
				and(
					eq(coreExternalId.nodeId, remove.id),
					notInArray(
						coreExternalId.source,
						tx
							.select({ source: coreExternalId.source })
							.from(coreExternalId)
							.where(eq(coreExternalId.nodeId, keep.id)),
					),
				),
			);
		await tx
			.update(coreEntity)
			.set({
				sortName: keep.sortName ?? remove.sortName,
				realName: keep.realName ?? remove.realName,
				pictureKey: keep.pictureKey ?? remove.pictureKey,
				noPicture: !keep.pictureKey && !remove.pictureKey && (keep.noPicture || remove.noPicture),
				urls: [...new Set([...keep.urls, ...remove.urls])],
			})
			.where(eq(coreEntity.id, keep.id));
		await tx.delete(coreNode).where(eq(coreNode.id, remove.id));
	}

	create({ externalIds, ...entity }: EntityFields) {
		return this.db.transaction(async (tx) => {
			const created = await createEntity(tx, entity);
			if (externalIds) {
				await setExternalIds(tx, entity.id, externalIds);
			}
			return created;
		});
	}

	// Through its node, its external ids with it. Postgres refuses it (23503) while a credit or a link uses the entity.
	async delete(id: string) {
		await this.db.delete(coreNode).where(and(eq(coreNode.id, id), eq(coreNode.type, "entity")));
	}

	// undefined when no entity has this id. Another kind moves the entity to it (see changeEntityKind).
	update({ id, kind, name, sortName, realName, pictureKey, noPicture, urls, medium, externalIds }: EntityFields) {
		return this.db.transaction(async (tx) => {
			const [current] = await tx.select({ kind: coreEntity.kind }).from(coreEntity).where(eq(coreEntity.id, id));
			if (!current) {
				return undefined;
			}
			const workMedium = kind === "work" ? medium : null;
			if (current.kind !== kind) {
				await changeEntityKind(tx, id, current.kind, kind, workMedium);
			} else if (kind === "work") {
				await tx.update(coreEntityWork).set({ medium: workMedium }).where(eq(coreEntityWork.id, id));
			}
			const [entity] = await tx
				.update(coreEntity)
				.set({ name, sortName, realName, pictureKey, noPicture, urls })
				.where(eq(coreEntity.id, id))
				.returning(ENTITY_ROW_COLUMNS);
			if (!entity) {
				return undefined;
			}
			await renameNode(tx, id, name);
			if (externalIds) {
				await setExternalIds(tx, id, externalIds);
			}
			return { ...entity, medium: workMedium };
		});
	}
}
