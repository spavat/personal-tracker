import type {
	Contributor,
	EntityComicRole,
	Reading,
	SaveEditionRequest,
	SaveReadingRequest,
	SaveSeriesItem,
	SaveWorkRequest,
	WorkOverview,
} from "@personal-tracker/shared/comic";

import { Inject, Injectable } from "@nestjs/common";
import { type AnyColumn, and, asc, between, eq, exists, inArray, isNotNull, or, sql, type SQL } from "drizzle-orm";

import type { ReportReadingRow, WorkRow } from "./comic.entity.js";

import { contains } from "../database/contains.query.js";
import { moveCredits } from "../database/credit.query.js";
import { DRIZZLE } from "../database/database.tokens.js";
import { Drizzle } from "../database/drizzle.js";
import { createNode, type EntityKind, renameNode, type Tx } from "../database/node.query.js";
import {
	comicEdition,
	comicEditionContributor,
	comicReading,
	comicSeries,
	comicSeriesItem,
	comicWork,
	comicWorkContributor,
	coreEntity,
	coreNode,
} from "../database/schema.js";
import { coverUrl, toContributorRows, toReading, toWork } from "./comic.entity.js";

// a work as saved: its cover as an S3 key
type WorkFields = Omit<SaveWorkRequest, "cover"> & { coverKey: string | null };

export interface WorkListFilters {
	search?: string;
	from?: string;
	to?: string;
	withReadings: boolean;
	sortField?: string;
	sortDirection?: string;
	limit?: number;
	// only these works (the works of a series' tree)
	workIds?: string[];
}

const READING_COLUMNS = {
	id: comicReading.id,
	editionId: comicReading.editionId,
	unit: comicReading.unit,
	number: comicReading.number,
	title: comicReading.title,
	date: comicReading.date,
	tags: comicReading.tags,
	createdAt: comicReading.createdAt,
};

// oldest first, as a work's page shows them
const READINGS_ORDER = [asc(comicReading.date), asc(comicReading.createdAt)];

@Injectable()
export class ComicRepository {
	constructor(@Inject(DRIZZLE) private readonly db: Drizzle) {}

	// With a period, a work is listed when it has a reading in it, and its dates and readings only count those.
	// search: in the titles and the contributors' names.
	async findAll({
		search,
		from,
		to,
		withReadings,
		sortField = "title",
		sortDirection = "asc",
		limit,
		workIds,
	}: WorkListFilters): Promise<WorkOverview[]> {
		const inPeriod = from && to ? between(comicReading.date, from, to) : undefined;

		const firstReadingDate = sql<string | null>`min(${comicReading.date})::text`;
		const lastReadingDate = sql<string | null>`max(${comicReading.date})::text`;
		const latestReadingCreated = sql<string | null>`max(${comicReading.createdAt})`;
		const contributors = sql<Contributor[]>`coalesce((
			select json_agg(
				json_build_object('entityId', e.id, 'name', e.name, 'creditedAs', c.credited_as, 'role', c.role)
				order by c.role, c."order"
			)
			from ${comicWorkContributor} c join ${coreEntity} e on e.id = c.entity_id
			where c.work_id = ${comicWork.id}
		), '[]')`;
		// by the first author or writer
		const firstContributor = sql`(
			select coalesce(e.sort_name, e.name)
			from ${comicWorkContributor} c join ${coreEntity} e on e.id = c.entity_id
			where c.work_id = ${comicWork.id}
			order by c.role, c."order" limit 1
		)`;
		const sortValues: Record<string, SQL | typeof comicWork.title> = {
			title: comicWork.title,
			status: sql`${comicWork.status}`,
			kind: sql`${comicWork.kind}`,
			demographic: sql`${comicWork.demographic}`,
			author: firstContributor,
			firstReadingDate,
			lastReadingDate,
			latestReadingCreated,
		};
		const sortValue = sortValues[sortField] ?? comicWork.title;

		const matches = search
			? or(
					contains(comicWork.title, search),
					contains(comicWork.altTitle, search),
					exists(
						this.db
							.select({ id: comicWorkContributor.entityId })
							.from(comicWorkContributor)
							.innerJoin(coreEntity, eq(coreEntity.id, comicWorkContributor.entityId))
							.where(
								and(eq(comicWorkContributor.workId, comicWork.id), contains(coreEntity.name, search)),
							),
					),
				)
			: undefined;

		const query = this.db
			.select({
				id: comicWork.id,
				kind: comicWork.kind,
				title: comicWork.title,
				altTitle: comicWork.altTitle,
				demographic: comicWork.demographic,
				genres: comicWork.genres,
				status: comicWork.status,
				links: comicWork.links,
				coverKey: comicWork.coverKey,
				publisher: sql<{ id: string; name: string } | null>`(
					select json_build_object('id', p.id, 'name', p.name) from ${coreEntity} p where p.id = ${comicWork.publisherId}
				)`,
				contributors,
				firstReadingDate,
				lastReadingDate,
				latestReadingCreated,
			})
			.from(comicWork)
			.leftJoin(comicEdition, eq(comicEdition.workId, comicWork.id))
			.leftJoin(comicReading, and(eq(comicReading.editionId, comicEdition.id), inPeriod))
			.where(and(matches, workIds ? inArray(comicWork.id, workIds) : undefined))
			.groupBy(comicWork.id)
			.having(inPeriod ? sql`count(${comicReading.id}) > 0` : undefined)
			.orderBy(
				sql`${sortValue} ${sql.raw(sortDirection === "desc" ? "desc" : "asc")} nulls last`,
				sql`${latestReadingCreated} desc nulls last`,
				asc(comicWork.title),
			)
			.$dynamic();
		const works = (await (limit ? query.limit(limit) : query)).map(({ coverKey, ...work }) => ({
			...work,
			cover: coverUrl(work.id, coverKey),
			// json_agg gives the timestamp with its T already, max() without it
			latestReadingCreated: work.latestReadingCreated?.replace(" ", "T") ?? null,
			links: work.links,
		}));
		if (!withReadings || !works.length) {
			return works;
		}

		const readings = await this.db
			.select({ ...READING_COLUMNS, workId: comicEdition.workId })
			.from(comicReading)
			.innerJoin(comicEdition, eq(comicEdition.id, comicReading.editionId))
			.where(
				and(
					inArray(
						comicEdition.workId,
						works.map(({ id }) => id),
					),
					inPeriod,
				),
			)
			.orderBy(...READINGS_ORDER);
		return works.map((work) => ({
			...work,
			readings: readings
				.filter(({ workId }) => workId === work.id)
				.map(({ workId: _, ...row }) => toReading(row)),
		}));
	}

	// The period's readings, each with its work and the language of its edition (a year's wrapped)
	findReportReadings(from: string, to: string): Promise<ReportReadingRow[]> {
		return this.db
			.select({
				unit: comicReading.unit,
				date: comicReading.date,
				language: comicEdition.language,
				workId: comicWork.id,
				title: comicWork.title,
				kind: comicWork.kind,
				demographic: comicWork.demographic,
				status: comicWork.status,
				coverKey: comicWork.coverKey,
			})
			.from(comicReading)
			.innerJoin(comicEdition, eq(comicEdition.id, comicReading.editionId))
			.innerJoin(comicWork, eq(comicWork.id, comicEdition.workId))
			.where(between(comicReading.date, from, to));
	}

	async findById(id: string) {
		const row = await this.db.query.comicWork.findFirst({
			where: { id },
			columns: { publisherId: false },
			with: {
				publisher: { columns: { id: true, name: true } },
				contributors: { with: { entity: { columns: { id: true, name: true } } }, orderBy: { order: "asc" } },
				// the series the work is directly in, and the series holding them
				series: {
					columns: { position: true, positionLabel: true },
					with: {
						series: {
							columns: { id: true, title: true },
							with: {
								parentItems: { columns: {}, with: { series: { columns: { id: true, title: true } } } },
							},
						},
					},
				},
				editions: {
					orderBy: { createdAt: "asc" },
					columns: { workId: false, publisherId: false, createdAt: false },
					with: {
						publisher: { columns: { id: true, name: true } },
						contributors: {
							with: { entity: { columns: { id: true, name: true } } },
							orderBy: { order: "asc" },
						},
						readings: { orderBy: { date: "asc", createdAt: "asc" } },
					},
				},
			},
		});
		return row ? toWork(row as unknown as WorkRow) : undefined;
	}

	// The work, with its first edition and the first reading on it
	insertWork(
		id: string,
		work: WorkFields,
		first: {
			edition: (SaveEditionRequest & { id: string }) | null;
			reading: Omit<SaveReadingRequest, "editionId"> | null;
		},
	) {
		return this.db.transaction(async (tx) => {
			await createNode(tx, { type: "comic_work", label: work.title, id });
			const { contributors, ...fields } = work;
			await tx.insert(comicWork).values({ id, ...fields });
			await this.replaceContributors(tx, id, contributors);
			if (first.edition) {
				await this.writeEdition(tx, id, true, first.edition);
				if (first.reading) {
					await tx.insert(comicReading).values({ ...first.reading, editionId: first.edition.id });
				}
			}
		});
	}

	// false for an unknown work
	updateWork(id: string, work: WorkFields) {
		return this.db.transaction(async (tx) => {
			const { contributors, ...fields } = work;
			const [updated] = await tx
				.update(comicWork)
				.set(fields)
				.where(eq(comicWork.id, id))
				.returning({ id: comicWork.id });
			if (!updated) {
				return false;
			}
			await renameNode(tx, id, work.title);
			await this.replaceContributors(tx, id, contributors);
			return true;
		});
	}

	// undefined for an unknown work
	async findCoverKey(id: string): Promise<string | null | undefined> {
		const [work] = await this.db
			.select({ coverKey: comicWork.coverKey })
			.from(comicWork)
			.where(eq(comicWork.id, id));
		return work && work.coverKey;
	}

	private async replaceContributors(tx: Tx, workId: string, contributors: SaveWorkRequest["contributors"]) {
		await tx.delete(comicWorkContributor).where(eq(comicWorkContributor.workId, workId));
		const rows = toContributorRows(contributors);
		if (rows.length) {
			await tx.insert(comicWorkContributor).values(rows.map((row) => ({ ...row, workId })));
		}
	}

	// how many of these entities exist with one of these kinds
	async countEntities(ids: string[], kinds: EntityKind[]) {
		if (!ids.length) {
			return 0;
		}
		const [{ count }] = await this.db
			.select({ count: sql<number>`count(*)`.mapWith(Number) })
			.from(coreEntity)
			.where(and(inArray(coreEntity.id, [...new Set(ids)]), inArray(coreEntity.kind, kinds)));
		return count;
	}

	// undefined when the work has no such edition
	async findEdition(workId: string, editionId: string) {
		const [edition] = await this.db
			.select({
				id: comicEdition.id,
				// a single-table select leaves its columns unqualified: the outer row is named explicitly
				nbReadings: sql<number>`(
					select count(*) from ${comicReading} r where r.edition_id = ${comicEdition}.id
				)`.mapWith(Number),
			})
			.from(comicEdition)
			.where(and(eq(comicEdition.id, editionId), eq(comicEdition.workId, workId)));
		return edition;
	}

	// false when the work (on create) or the edition (on update) doesn't exist
	saveEdition(workId: string, isNew: boolean, edition: SaveEditionRequest & { id: string }) {
		return this.db.transaction(async (tx) => {
			const [work] = await tx.select({ id: comicWork.id }).from(comicWork).where(eq(comicWork.id, workId));
			return work ? this.writeEdition(tx, workId, isNew, edition) : false;
		});
	}

	// false for an unknown edition (on update)
	private async writeEdition(
		tx: Tx,
		workId: string,
		isNew: boolean,
		{ id, translators, ...fields }: SaveEditionRequest & { id: string },
	) {
		if (isNew) {
			await tx.insert(comicEdition).values({ id, workId, ...fields });
		} else {
			const [updated] = await tx
				.update(comicEdition)
				.set(fields)
				.where(and(eq(comicEdition.id, id), eq(comicEdition.workId, workId)))
				.returning({ id: comicEdition.id });
			if (!updated) {
				return false;
			}
			await tx.delete(comicEditionContributor).where(eq(comicEditionContributor.editionId, id));
		}
		const rows = toContributorRows(translators.map((credit) => ({ ...credit, role: "translator" as const })));
		if (rows.length) {
			await tx.insert(comicEditionContributor).values(rows.map((row) => ({ ...row, editionId: id })));
		}
		return true;
	}

	async deleteEdition(workId: string, editionId: string) {
		await this.db.delete(comicEdition).where(and(eq(comicEdition.id, editionId), eq(comicEdition.workId, workId)));
	}

	// undefined when the edition isn't one of the work's
	async insertReading(workId: string, { editionId, ...fields }: SaveReadingRequest): Promise<Reading | undefined> {
		if (!(await this.findEdition(workId, editionId))) {
			return undefined;
		}
		const [reading] = await this.db
			.insert(comicReading)
			.values({ ...fields, editionId })
			.returning(READING_COLUMNS);
		return toReading(reading);
	}

	// undefined when the work has no such reading (its new edition is checked by the service)
	async updateReading(workId: string, readingId: string, fields: SaveReadingRequest) {
		const [reading] = await this.db
			.update(comicReading)
			.set(fields)
			.where(this.readingOfWork(workId, readingId))
			.returning(READING_COLUMNS);
		return reading ? toReading(reading) : undefined;
	}

	// false when the work has no such reading
	async deleteReading(workId: string, readingId: string) {
		const deleted = await this.db
			.delete(comicReading)
			.where(this.readingOfWork(workId, readingId))
			.returning({ id: comicReading.id });
		return deleted.length > 0;
	}

	// A merge: the work and edition credits of an entity, and the works and editions it publishes, go to another one
	// Per entity and role: the ids of its works. On the work: its contributor roles and its original publisher; on one
	// of its editions: translator, publisher. entityId: only this one.
	async findEntityWorkIds(
		entityId?: string,
	): Promise<Array<{ entityId: string; role: EntityComicRole; ids: string[] }>> {
		const ids = (column: AnyColumn) => sql<string[]>`array_agg(distinct ${column})::text[]`;
		const publisherOf = (column: AnyColumn) => (entityId ? eq(column, entityId) : isNotNull(column));
		const [contributions, translations, originals, editions] = await Promise.all([
			this.db
				.select({
					entityId: comicWorkContributor.entityId,
					role: comicWorkContributor.role,
					ids: ids(comicWorkContributor.workId),
				})
				.from(comicWorkContributor)
				.where(entityId ? eq(comicWorkContributor.entityId, entityId) : undefined)
				.groupBy(comicWorkContributor.entityId, comicWorkContributor.role),
			this.db
				.select({ entityId: comicEditionContributor.entityId, ids: ids(comicEdition.workId) })
				.from(comicEditionContributor)
				.innerJoin(comicEdition, eq(comicEdition.id, comicEditionContributor.editionId))
				.where(entityId ? eq(comicEditionContributor.entityId, entityId) : undefined)
				.groupBy(comicEditionContributor.entityId),
			this.db
				.select({ entityId: comicWork.publisherId, ids: ids(comicWork.id) })
				.from(comicWork)
				.where(publisherOf(comicWork.publisherId))
				.groupBy(comicWork.publisherId),
			this.db
				.select({ entityId: comicEdition.publisherId, ids: ids(comicEdition.workId) })
				.from(comicEdition)
				.where(publisherOf(comicEdition.publisherId))
				.groupBy(comicEdition.publisherId),
		]);
		// a publisher of the work and of one of its editions: one row, each work once
		const published = new Map<string, Set<string>>();
		for (const row of [...originals, ...editions]) {
			const works = published.get(row.entityId!) ?? new Set<string>();
			row.ids.forEach((id) => works.add(id));
			published.set(row.entityId!, works);
		}
		return [
			...contributions,
			...translations.map((row) => ({ ...row, role: "translator" as const })),
			...[...published].map(([id, works]) => ({ entityId: id, role: "publisher" as const, ids: [...works] })),
		];
	}

	async moveEntityCredits(tx: Tx, fromId: string, toId: string) {
		await moveCredits(tx, comicWorkContributor, "work_id", fromId, toId);
		await moveCredits(tx, comicEditionContributor, "edition_id", fromId, toId);
		await tx.update(comicWork).set({ publisherId: toId }).where(eq(comicWork.publisherId, fromId));
		await tx.update(comicEdition).set({ publisherId: toId }).where(eq(comicEdition.publisherId, fromId));
	}

	private readingOfWork(workId: string, readingId: string) {
		return and(
			eq(comicReading.id, readingId),
			inArray(
				comicReading.editionId,
				this.db.select({ id: comicEdition.id }).from(comicEdition).where(eq(comicEdition.workId, workId)),
			),
		);
	}

	findAllSeries() {
		return this.db
			.select({ id: comicSeries.id, title: comicSeries.title })
			.from(comicSeries)
			.orderBy(asc(comicSeries.title));
	}

	// all the items of all the series: the trees are built from them (common/series.entity.ts)
	findAllSeriesItems() {
		return this.db
			.select({
				seriesId: comicSeriesItem.seriesId,
				position: comicSeriesItem.position,
				positionLabel: comicSeriesItem.positionLabel,
				memberId: comicSeriesItem.workId,
				childSeriesId: comicSeriesItem.childSeriesId,
			})
			.from(comicSeriesItem);
	}

	async findSeries(id: string) {
		const [series] = await this.db
			.select({ id: comicSeries.id, title: comicSeries.title })
			.from(comicSeries)
			.where(eq(comicSeries.id, id));
		return series;
	}

	// how many of these works exist
	async countWorks(ids: string[]) {
		if (!ids.length) {
			return 0;
		}
		const [{ count }] = await this.db
			.select({ count: sql<number>`count(*)`.mapWith(Number) })
			.from(comicWork)
			.where(inArray(comicWork.id, [...new Set(ids)]));
		return count;
	}

	// how many of these series exist
	async countSeries(ids: string[]) {
		if (!ids.length) {
			return 0;
		}
		const [{ count }] = await this.db
			.select({ count: sql<number>`count(*)`.mapWith(Number) })
			.from(comicSeries)
			.where(inArray(comicSeries.id, [...new Set(ids)]));
		return count;
	}

	// The items are rewritten as a whole, positions 1..n in the given order.
	// undefined when updating an unknown series, else its id.
	saveSeries({ id, title, items }: { id?: string; title: string; items: SaveSeriesItem[] }) {
		return this.db.transaction(async (tx) => {
			let seriesId = id;
			if (seriesId) {
				const [updated] = await tx
					.update(comicSeries)
					.set({ title })
					.where(eq(comicSeries.id, seriesId))
					.returning({ id: comicSeries.id });
				if (!updated) {
					return undefined;
				}
				await renameNode(tx, seriesId, title);
				await tx.delete(comicSeriesItem).where(eq(comicSeriesItem.seriesId, seriesId));
			} else {
				seriesId = await createNode(tx, { type: "comic_series", label: title });
				await tx.insert(comicSeries).values({ id: seriesId, title });
			}
			const savedId = seriesId;
			if (items.length) {
				await tx.insert(comicSeriesItem).values(
					items.map((item, i) => ({
						seriesId: savedId,
						position: i + 1,
						positionLabel: item.positionLabel,
						workId: item.kind === "work" ? item.workId : null,
						childSeriesId: item.kind === "series" ? item.seriesId : null,
					})),
				);
			}
			return seriesId;
		});
	}

	// through its node: its items go with it, and it leaves the series holding it (its works and sub-series stay)
	async deleteSeries(id: string) {
		await this.db.delete(coreNode).where(and(eq(coreNode.id, id), eq(coreNode.type, "comic_series")));
	}
}
