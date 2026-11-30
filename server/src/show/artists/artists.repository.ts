import { Inject, Injectable } from "@nestjs/common";
import { and, AnyColumn, asc, eq, isNotNull, or, sql } from "drizzle-orm";

import type { Tx } from "../../database/node.query.js";

import { contains } from "../../database/contains.query.js";
import { DRIZZLE } from "../../database/database.tokens.js";
import { Drizzle } from "../../database/drizzle.js";
import {
	showModel,
	showModelRole,
	showPerformance,
	showRole,
	showSpectacle,
	showSpectacleCreative,
} from "../../database/schema.js";
import {
	hasVisiblePerformance,
	visiblePerformanceDate,
	visibleSpectacle,
} from "../performances/visible-performance.query.js";
import { placeNameAt } from "../places/places.repository.js";

// An artist is an entity credited in a show role, model role or creative team. Self-contained, for RQB RAW filters
// too.
function isShowCredited(entityId: AnyColumn) {
	return sql`(exists (select 1 from ${showRole} where ${showRole.entityId} = ${entityId})
		or exists (select 1 from ${showModelRole} where ${showModelRole.entityId} = ${entityId})
		or exists (select 1 from ${showSpectacleCreative} where ${showSpectacleCreative.entityId} = ${entityId}))`;
}

@Injectable()
export class ArtistsRepository {
	constructor(@Inject(DRIZZLE) private readonly db: Drizzle) {}

	async findByIdWithPerformances(entityId: string) {
		const artist = await this.db.query.coreEntity.findFirst({
			columns: { id: true, kind: true, name: true, sortName: true, pictureKey: true },
			where: { id: entityId },
			with: {
				showRoles: {
					where: hasVisiblePerformance(),
					with: {
						performance: {
							extras: { placeName: placeNameAt },
							with: {
								spectacle: true,
								place: true,
							},
						},
					},
				},
			},
		});

		artist?.showRoles.sort((a, b) => (a.performance?.date ?? "").localeCompare(b.performance?.date ?? ""));

		return artist;
	}

	// Per entity credited in a show: its spectacles (through a performance, a cast model or a creative team) and its
	// performances, the ones a visitor may see. entityId: only this one.
	async countEntityCredits(entityId?: string) {
		const spectacleIds = (column: AnyColumn) => sql<string[]>`array_agg(distinct ${column})::text[]`;
		const [roles, modelRoles, creatives] = await Promise.all([
			this.db
				.select({
					entityId: showRole.entityId,
					spectacleIds: spectacleIds(showPerformance.spectacleId),
					nbPerformances: sql<number>`count(distinct ${showPerformance.id})::int`,
				})
				.from(showRole)
				.innerJoin(
					showPerformance,
					and(eq(showPerformance.id, showRole.performanceId), visiblePerformanceDate(showPerformance.date)),
				)
				.where(entityId ? eq(showRole.entityId, entityId) : isNotNull(showRole.entityId))
				.groupBy(showRole.entityId),
			this.db
				.select({ entityId: showModelRole.entityId, spectacleIds: spectacleIds(showModel.spectacleId) })
				.from(showModelRole)
				.innerJoin(showModel, eq(showModel.id, showModelRole.modelId))
				.where(
					and(
						visibleSpectacle(showModel.spectacleId),
						entityId ? eq(showModelRole.entityId, entityId) : isNotNull(showModelRole.entityId),
					),
				)
				.groupBy(showModelRole.entityId),
			this.db
				.select({
					entityId: showSpectacleCreative.entityId,
					spectacleIds: spectacleIds(showSpectacleCreative.spectacleId),
				})
				.from(showSpectacleCreative)
				.where(
					and(
						visibleSpectacle(showSpectacleCreative.spectacleId),
						entityId ? eq(showSpectacleCreative.entityId, entityId) : undefined,
					),
				)
				.groupBy(showSpectacleCreative.entityId),
		]);
		const credits = new Map<string, { spectacleIds: Set<string>; nbPerformances: number }>();
		const creditsOf = (id: string) =>
			credits.get(id) ?? credits.set(id, { spectacleIds: new Set(), nbPerformances: 0 }).get(id)!;
		for (const row of roles) {
			const entry = creditsOf(row.entityId!);
			row.spectacleIds.forEach((id) => entry.spectacleIds.add(id));
			entry.nbPerformances = row.nbPerformances;
		}
		for (const row of [...modelRoles, ...creatives]) {
			const entry = creditsOf(row.entityId!);
			row.spectacleIds.forEach((id) => entry.spectacleIds.add(id));
		}
		return new Map(
			[...credits].map(([id, { spectacleIds: ids, nbPerformances }]) => [
				id,
				{ spectacles: ids.size, performances: nbPerformances },
			]),
		);
	}

	// The artist's roles in the spectacles' cast models, by spectacle then model; a visitor only gets the spectacles
	// with a visible performance
	findModelRoles(entityId: string) {
		return this.db
			.select({
				id: showModelRole.id,
				role: showModelRole.name,
				model: showModel.name,
				spectacleId: showSpectacle.id,
				spectacleName: showSpectacle.name,
			})
			.from(showModelRole)
			.innerJoin(showModel, eq(showModel.id, showModelRole.modelId))
			.innerJoin(showSpectacle, eq(showSpectacle.id, showModel.spectacleId))
			.where(and(eq(showModelRole.entityId, entityId), visibleSpectacle(showModel.spectacleId)))
			.orderBy(asc(showSpectacle.name), asc(showModel.name), asc(showModelRole.order));
	}

	// The artist's creative credits, in their order (sorted by spectacle and category by the caller); a visitor only
	// gets the spectacles with a visible performance
	findCreatives(entityId: string) {
		return this.db
			.select({
				id: showSpectacleCreative.id,
				category: showSpectacleCreative.category,
				label: showSpectacleCreative.label,
				spectacleId: showSpectacle.id,
				spectacleName: showSpectacle.name,
			})
			.from(showSpectacleCreative)
			.innerJoin(showSpectacle, eq(showSpectacle.id, showSpectacleCreative.spectacleId))
			.where(
				and(eq(showSpectacleCreative.entityId, entityId), visibleSpectacle(showSpectacleCreative.spectacleId)),
			)
			.orderBy(asc(showSpectacleCreative.order));
	}

	// A merge: the roles of an entity (in performances and cast models) go to another one
	async moveEntityCredits(tx: Tx, fromId: string, toId: string) {
		await tx.update(showRole).set({ entityId: toId }).where(eq(showRole.entityId, fromId));
		await tx.update(showModelRole).set({ entityId: toId }).where(eq(showModelRole.entityId, fromId));
		// a creative credit the kept entity already has (same spectacle, category and label) is dropped
		await tx.delete(showSpectacleCreative).where(
			and(
				eq(showSpectacleCreative.entityId, fromId),
				sql`exists (
					select 1 from ${showSpectacleCreative} kept
					where kept.entity_id = ${toId} and kept.spectacle_id = ${showSpectacleCreative}.spectacle_id
						and kept.category = ${showSpectacleCreative}.category
						and kept.label is not distinct from ${showSpectacleCreative}.label
				)`,
			),
		);
		await tx
			.update(showSpectacleCreative)
			.set({ entityId: toId })
			.where(eq(showSpectacleCreative.entityId, fromId));
	}

	findByName(search: string) {
		return this.db.query.coreEntity.findMany({
			columns: { id: true, name: true },
			where: {
				RAW: (t) => and(or(contains(t.name, search), contains(t.realName, search)), isShowCredited(t.id))!,
			},
			with: {
				showRoles: {
					where: hasVisiblePerformance(),
					with: {
						performance: true,
					},
				},
			},
		});
	}
}
