import type {
	BookModel,
	BookOverview,
	BookType,
	BookSeries,
	Credit,
	EntityBookRole,
	SaveSeriesItem,
	ReadingDetails,
	ReadingModelItem,
} from "@personal-tracker/shared/book";
import type { ExternalIds } from "@personal-tracker/shared/common";

import { Inject, Injectable } from "@nestjs/common";
import { and, type AnyColumn, asc, between, eq, inArray, isNotNull, isNull, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import type { EditionType, ReadingStatus } from "./book.entity.js";

import { moveCredits } from "../database/credit.query.js";
import { DRIZZLE } from "../database/database.tokens.js";
import { Drizzle } from "../database/drizzle.js";
import {
	createNode,
	type EntityKind,
	findTakenExternalId,
	renameNode,
	setExternalIds,
	type Tx,
} from "../database/node.query.js";
import {
	coreEntity,
	coreNode,
	bookBook,
	bookBookContributor,
	bookEdition,
	bookEditionContributor,
	bookEntry,
	bookModel,
	bookReading,
	bookSeries,
	bookSeriesItem,
} from "../database/schema.js";
import { portraitUrl } from "../entities/entity.entity.js";
import { coverUrl, toBook, toDetails, toEntries } from "./book.entity.js";

interface BookListFilters {
	from?: string;
	to?: string;
	withReadingsDetails: boolean;
	sortField?: string;
	sortDirection?: string;
	limit?: number;
	// only these books (the books of a series' tree)
	bookIds?: string[];
}

export type CreditFields = { entityId: string; creditedAs: string | null };

export interface BookFields {
	book: string;
	authors: CreditFields[];
	originalLanguage: string;
	originalYear: number | null;
	country: string;
	type: BookType | null;
	genre: string | null;
	subgenres: string[];
	tags: string[];
	// left out = unchanged
	externalIds?: ExternalIds;
}

export interface EditionFields {
	id: string;
	title: string | null;
	publisherId: string | null;
	collection: string | null;
	translators: CreditFields[];
	language: string | null;
	pages: number | null;
	type: EditionType;
	isbn: string | null;
	year: number | null;
	coverKey: string | null;
	modelId: string | null;
	// left out = unchanged
	externalIds?: ExternalIds;
}

const WITH_DETAILS = {
	contributors: { with: { entity: true }, orderBy: { order: "asc" } },
	externalIds: true,
	models: { orderBy: { name: "asc" } },
	// the series the book is directly in, and the series holding them
	series: { with: { series: { with: { parentItems: { with: { series: true } } } } } },
	editions: {
		orderBy: { createdAt: "asc" },
		with: {
			publisher: true,
			contributors: { with: { entity: true }, orderBy: { order: "asc" } },
			externalIds: true,
			readings: { with: { entries: { orderBy: { date: "asc" } } } },
		},
	},
} as const;

const mainEdition = alias(bookEdition, "main_edition");

@Injectable()
export class BookRepository {
	constructor(@Inject(DRIZZLE) private readonly db: Drizzle) {}

	// With a period, a book or a reading is listed when it has an entry in it, and its details only hold
	// the entries in it. A reading's own dates always come from all its entries.
	async findAll({
		from,
		to,
		withReadingsDetails,
		sortField = "book",
		sortDirection = "asc",
		limit,
		bookIds,
	}: BookListFilters) {
		const inPeriod = from && to ? between(bookEntry.date, from, to) : undefined;

		const firstReadDate = sql<string | null>`min(${bookEntry.date})::text`;
		const lastReadDate = sql<string | null>`max(${bookEntry.date})::text`;
		// with a period, only the readings with an entry in it count
		const nbReadings = sql<number>`count(distinct ${inPeriod ? bookEntry.readingId : bookReading.id})`.mapWith(
			Number,
		);
		const authors = sql<Credit[]>`coalesce((
			select json_agg(
				json_build_object('entityId', e.id, 'name', e.name, 'creditedAs', bc.credited_as) order by bc."order"
			)
			from ${bookBookContributor} bc join ${coreEntity} e on e.id = bc.entity_id
			where bc.book_id = ${bookBook.id} and bc.role = 'author'
		), '[]')`;
		// by the sort name of the first author ("Carroll, Lewis"), else its name
		const firstAuthor = sql`(
			select coalesce(e.sort_name, e.name)
			from ${bookBookContributor} bc join ${coreEntity} e on e.id = bc.entity_id
			where bc.book_id = ${bookBook.id} and bc.role = 'author'
			order by bc."order" limit 1
		)`;
		// the edition of the latest reading, else the first one
		const mainEditionId = sql`(
			select e.id from ${bookEdition} e
			left join ${bookReading} r on r.edition_id = e.id
			left join ${bookEntry} en on en.reading_id = r.id
			where e.book_id = ${bookBook.id}
			group by e.id
			order by max(en.date) desc nulls last, e.created_at, e.id
			limit 1
		)`;
		const sortValues: Record<string, SQL | typeof bookBook.title> = {
			book: bookBook.title,
			author: firstAuthor,
			originalYear: sql`${bookBook.originalYear}`,
			language: sql`${mainEdition.language}`,
			country: sql`${bookBook.country}`,
			nbReadings,
			firstReadDate,
			lastReadDate,
			pages: sql`${mainEdition.pages}`,
		};
		const sortValue = sortValues[sortField] ?? bookBook.title;

		const query = this.db
			.select({
				id: bookBook.id,
				book: bookBook.title,
				authors,
				originalLanguage: bookBook.originalLanguage,
				originalYear: bookBook.originalYear,
				language: mainEdition.language,
				country: bookBook.country,
				type: bookBook.type,
				genre: bookBook.genre,
				subgenres: bookBook.subgenres,
				tags: bookBook.tags,
				pages: mainEdition.pages,
				editionTitle: mainEdition.title,
				mainEditionId: mainEdition.id,
				coverKey: mainEdition.coverKey,
				// the series the book is directly in, each with the series holding it
				series: sql<BookSeries[]>`coalesce((
					select json_agg(
						json_build_object(
							'id', s.id, 'title', s.title, 'position', si.position, 'positionLabel', si.position_label,
							'parents', coalesce((
								select json_agg(json_build_object('id', p.id, 'title', p.title) order by p.title)
								from ${bookSeriesItem} pi join ${bookSeries} p on p.id = pi.series_id
								where pi.child_series_id = s.id
							), '[]')
						)
						order by s.title
					)
					from ${bookSeriesItem} si join ${bookSeries} s on s.id = si.series_id
					where si.book_id = ${bookBook.id}
				), '[]')`,
				models: sql<BookModel[]>`coalesce((
					select json_agg(json_build_object('id', m.id, 'name', m.name, 'tree', m.tree) order by m.name)
					from ${bookModel} m where m.book_id = ${bookBook.id}
				), '[]')`,
				readingDates: sql<
					string[]
				>`coalesce(array_agg(distinct ${bookEntry.date}::text) filter (where ${bookEntry.date} is not null), '{}')`,
				firstReadDate,
				lastReadDate,
				nbReadings,
			})
			.from(bookBook)
			.leftJoin(mainEdition, eq(mainEdition.id, mainEditionId))
			.leftJoin(bookEdition, eq(bookEdition.bookId, bookBook.id))
			.leftJoin(bookReading, eq(bookReading.editionId, bookEdition.id))
			.leftJoin(bookEntry, and(eq(bookEntry.readingId, bookReading.id), inPeriod))
			.where(bookIds ? inArray(bookBook.id, bookIds) : undefined)
			.groupBy(bookBook.id, mainEdition.id)
			.having(inPeriod ? sql`count(${bookEntry.date}) > 0` : undefined)
			.orderBy(
				sql`${sortValue} ${sql.raw(sortDirection === "desc" ? "desc" : "asc")} nulls last`,
				asc(bookBook.title),
			)
			.$dynamic();
		const books = await (limit ? query.limit(limit) : query);
		if (!books.length) {
			return [];
		}

		const readings = await this.db
			.select({
				id: bookReading.id,
				bookId: bookEdition.bookId,
				status: bookReading.status,
				language: bookEdition.language,
				readingDates: sql<
					string[]
				>`coalesce(array_agg(distinct ${bookEntry.date}::text) filter (where ${bookEntry.date} is not null), '{}')`,
				firstReadDate,
				lastReadDate,
			})
			.from(bookReading)
			.innerJoin(bookEdition, eq(bookEdition.id, bookReading.editionId))
			.leftJoin(bookEntry, eq(bookEntry.readingId, bookReading.id))
			.where(
				inArray(
					bookEdition.bookId,
					books.map(({ id }) => id),
				),
			)
			.groupBy(bookReading.id, bookEdition.bookId, bookEdition.language)
			.having(inPeriod ? sql`bool_or(${inPeriod})` : undefined)
			.orderBy(sql`${firstReadDate} nulls last`);

		const entries = withReadingsDetails
			? await this.db
					.select({
						readingId: bookEntry.readingId,
						chapterId: bookEntry.chapterId,
						date: bookEntry.date,
						tags: bookEntry.tags,
					})
					.from(bookEntry)
					.where(
						and(
							inArray(
								bookEntry.readingId,
								readings.map(({ id }) => id),
							),
							inPeriod,
						),
					)
					.orderBy(asc(bookEntry.date))
			: [];

		return books.map(({ mainEditionId, coverKey, ...book }) => ({
			...book,
			editionId: mainEditionId,
			originalLanguage: book.originalLanguage ?? "",
			country: book.country ?? "",
			language: book.language ?? "",
			cover: mainEditionId ? coverUrl(mainEditionId, coverKey) : null,
			readings: readings
				.filter(({ bookId }) => bookId === book.id)
				.map(({ bookId: _bookId, ...reading }) => ({
					...reading,
					language: reading.language ?? "",
					...(withReadingsDetails && {
						details: toDetails(entries.filter(({ readingId }) => readingId === reading.id)),
					}),
				})),
		})) as BookOverview[];
	}

	// the portraits of these entities, by id (none: no portrait)
	async findEntityPictures(ids: string[]) {
		const rows = ids.length
			? await this.db
					.select({ id: coreEntity.id, pictureKey: coreEntity.pictureKey })
					.from(coreEntity)
					.where(inArray(coreEntity.id, ids))
			: [];
		return new Map(rows.map(({ id, pictureKey }) => [id, portraitUrl(id, pictureKey)]));
	}

	findTaxonomies() {
		return this.db
			.select({ genre: bookBook.genre, subgenres: bookBook.subgenres, tags: bookBook.tags })
			.from(bookBook);
	}

	async findById(id: string) {
		const row = await this.db.query.bookBook.findFirst({ where: { id }, with: WITH_DETAILS });
		return row ? toBook(row) : undefined;
	}

	// A new book comes with an empty model and an empty edition
	insert(
		id: string,
		{ book, authors, originalLanguage, originalYear, country, externalIds, ...taxonomy }: BookFields,
	) {
		return this.db.transaction(async (tx) => {
			await createNode(tx, { type: "book", label: book, id });
			await tx.insert(bookBook).values({
				id,
				title: book,
				originalLanguage: originalLanguage || null,
				originalYear,
				country: country || null,
				...taxonomy,
			});
			await this.replaceAuthors(tx, id, authors);
			if (externalIds) {
				await setExternalIds(tx, id, externalIds);
			}
			const [model] = await tx
				.insert(bookModel)
				.values({ bookId: id, name: "Modèle" })
				.returning({ id: bookModel.id });
			const editionId = await createNode(tx, { type: "book_edition", label: book });
			await tx.insert(bookEdition).values({ id: editionId, bookId: id, modelId: model.id });
		});
	}

	update(
		id: string,
		{ book, authors, originalLanguage, originalYear, country, externalIds, ...taxonomy }: BookFields,
	) {
		return this.db.transaction(async (tx) => {
			const [updated] = await tx
				.update(bookBook)
				.set({
					title: book,
					originalLanguage: originalLanguage || null,
					originalYear,
					country: country || null,
					...taxonomy,
				})
				.where(eq(bookBook.id, id))
				.returning({ id: bookBook.id });
			if (!updated) {
				return;
			}
			await renameNode(tx, id, book);
			// the editions without a title of their own are named after the book
			await tx
				.update(coreNode)
				.set({ label: book })
				.where(
					inArray(
						coreNode.id,
						tx
							.select({ id: bookEdition.id })
							.from(bookEdition)
							.where(and(eq(bookEdition.bookId, id), isNull(bookEdition.title))),
					),
				);
			await this.replaceAuthors(tx, id, authors);
			if (externalIds) {
				await setExternalIds(tx, id, externalIds);
			}
		});
	}

	// the first of these external ids already held by another node than `nodeId`
	findTakenExternalId(externalIds: ExternalIds, nodeId?: string) {
		return findTakenExternalId(this.db, externalIds, nodeId);
	}

	private async replaceAuthors(tx: Tx, bookId: string, authors: CreditFields[]) {
		await tx
			.delete(bookBookContributor)
			.where(and(eq(bookBookContributor.bookId, bookId), eq(bookBookContributor.role, "author")));
		const credits = uniqueCredits(authors);
		if (credits.length) {
			await tx
				.insert(bookBookContributor)
				.values(credits.map((credit, order) => ({ ...credit, bookId, role: "author" as const, order })));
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

	// The entities credited as author, with how many of their books are in the tracker and read
	// The entity's credits, one per book and role: on the book (author, illustrator, preface), on one of its editions
	// (translator, publisher)
	async findEntityBookRoles(entityId: string): Promise<Array<{ bookId: string; role: EntityBookRole }>> {
		const [books, translations, publications] = await Promise.all([
			this.db
				.select({ bookId: bookBookContributor.bookId, role: bookBookContributor.role })
				.from(bookBookContributor)
				.where(eq(bookBookContributor.entityId, entityId)),
			this.db
				.selectDistinct({ bookId: bookEdition.bookId })
				.from(bookEditionContributor)
				.innerJoin(bookEdition, eq(bookEdition.id, bookEditionContributor.editionId))
				.where(eq(bookEditionContributor.entityId, entityId)),
			this.db
				.selectDistinct({ bookId: bookEdition.bookId })
				.from(bookEdition)
				.where(eq(bookEdition.publisherId, entityId)),
		]);
		return [
			...books,
			...translations.map(({ bookId }) => ({ bookId, role: "translator" as const })),
			...publications.map(({ bookId }) => ({ bookId, role: "publisher" as const })),
		];
	}

	// Per entity and role (see findEntityBookRoles): the ids of its books. entityId: only this one.
	async findEntityBookIds(
		entityId?: string,
	): Promise<Array<{ entityId: string; role: EntityBookRole; ids: string[] }>> {
		const ids = (column: AnyColumn) => sql<string[]>`array_agg(distinct ${column})::text[]`;
		const [books, translations, publications] = await Promise.all([
			this.db
				.select({
					entityId: bookBookContributor.entityId,
					role: bookBookContributor.role,
					ids: ids(bookBookContributor.bookId),
				})
				.from(bookBookContributor)
				.where(entityId ? eq(bookBookContributor.entityId, entityId) : undefined)
				.groupBy(bookBookContributor.entityId, bookBookContributor.role),
			this.db
				.select({ entityId: bookEditionContributor.entityId, ids: ids(bookEdition.bookId) })
				.from(bookEditionContributor)
				.innerJoin(bookEdition, eq(bookEdition.id, bookEditionContributor.editionId))
				.where(entityId ? eq(bookEditionContributor.entityId, entityId) : undefined)
				.groupBy(bookEditionContributor.entityId),
			this.db
				.select({ entityId: bookEdition.publisherId, ids: ids(bookEdition.bookId) })
				.from(bookEdition)
				.where(entityId ? eq(bookEdition.publisherId, entityId) : isNotNull(bookEdition.publisherId))
				.groupBy(bookEdition.publisherId),
		]);
		return [
			...books,
			...translations.map((row) => ({ ...row, role: "translator" as const })),
			...publications.map((row) => ({ ...row, entityId: row.entityId!, role: "publisher" as const })),
		];
	}

	// A merge: the book and edition credits of an entity, and the editions it publishes, go to another one
	async moveEntityCredits(tx: Tx, fromId: string, toId: string) {
		await moveCredits(tx, bookBookContributor, "book_id", fromId, toId);
		await moveCredits(tx, bookEditionContributor, "edition_id", fromId, toId);
		await tx.update(bookEdition).set({ publisherId: toId }).where(eq(bookEdition.publisherId, fromId));
	}

	// undefined when the book has no such edition
	async findEdition(bookId: string, editionId: string) {
		const [edition] = await this.db
			.select({
				id: bookEdition.id,
				coverKey: bookEdition.coverKey,
				modelId: bookEdition.modelId,
				// a single-table select leaves its columns unqualified ("id"): in a correlated subquery they would
				// name the subquery's own table, so the outer row is named explicitly
				nbReadings: sql<number>`(
					select count(*) from ${bookReading} r where r.edition_id = ${bookEdition}.id
				)`.mapWith(Number),
				nbBookEditions: sql<number>`(
					select count(*) from ${bookEdition} e where e.book_id = ${bookEdition}.book_id
				)`.mapWith(Number),
			})
			.from(bookEdition)
			.where(and(eq(bookEdition.id, editionId), eq(bookEdition.bookId, bookId)));
		return edition;
	}

	async findCoverKey(editionId: string) {
		const [edition] = await this.db
			.select({ coverKey: bookEdition.coverKey })
			.from(bookEdition)
			.where(eq(bookEdition.id, editionId));
		return edition?.coverKey ?? null;
	}

	// false when the book (on create) or the edition (on update) doesn't exist
	saveEdition(bookId: string, isNew: boolean, { id, translators, externalIds, ...fields }: EditionFields) {
		return this.db.transaction(async (tx) => {
			const [book] = await tx.select({ title: bookBook.title }).from(bookBook).where(eq(bookBook.id, bookId));
			if (!book) {
				return false;
			}
			// named after its own title, else its book's
			const label = fields.title ?? book.title;
			if (isNew) {
				await createNode(tx, { type: "book_edition", label, id });
				await tx.insert(bookEdition).values({ id, bookId, ...fields });
			} else {
				const [updated] = await tx
					.update(bookEdition)
					.set(fields)
					.where(and(eq(bookEdition.id, id), eq(bookEdition.bookId, bookId)))
					.returning({ id: bookEdition.id });
				if (!updated) {
					return false;
				}
				await renameNode(tx, id, label);
			}
			if (externalIds) {
				await setExternalIds(tx, id, externalIds);
			}
			await tx
				.delete(bookEditionContributor)
				.where(and(eq(bookEditionContributor.editionId, id), eq(bookEditionContributor.role, "translator")));
			const credits = uniqueCredits(translators);
			if (credits.length) {
				await tx.insert(bookEditionContributor).values(
					credits.map((credit, order) => ({
						...credit,
						editionId: id,
						role: "translator" as const,
						order,
					})),
				);
			}
			return true;
		});
	}

	// through its node: the edition and its external ids go with it
	async deleteEdition(bookId: string, editionId: string) {
		await this.db.delete(coreNode).where(
			inArray(
				coreNode.id,
				this.db
					.select({ id: bookEdition.id })
					.from(bookEdition)
					.where(and(eq(bookEdition.id, editionId), eq(bookEdition.bookId, bookId))),
			),
		);
	}

	// undefined when the book has no such model
	async findModel(bookId: string, modelId: string) {
		const [model] = await this.db
			.select({
				id: bookModel.id,
				// its chapters can't change for the editions that are read
				nbReadEditions: sql<number>`(
					select count(distinct e.id) from ${bookEdition} e join ${bookReading} r on r.edition_id = e.id
					where e.model_id = ${bookModel}.id
				)`.mapWith(Number),
			})
			.from(bookModel)
			.where(and(eq(bookModel.id, modelId), eq(bookModel.bookId, bookId)));
		return model;
	}

	// false when the book (on create) or the model (on update) doesn't exist
	// the model's id, undefined for an unknown book or model
	async saveModel(bookId: string, { id, name, tree }: { id?: string; name: string; tree: ReadingModelItem[] }) {
		if (id) {
			const [updated] = await this.db
				.update(bookModel)
				.set({ name, tree })
				.where(and(eq(bookModel.id, id), eq(bookModel.bookId, bookId)))
				.returning({ id: bookModel.id });
			return updated?.id;
		}
		const [book] = await this.db.select({ id: bookBook.id }).from(bookBook).where(eq(bookBook.id, bookId));
		if (!book) {
			return undefined;
		}
		const [created] = await this.db
			.insert(bookModel)
			.values({ bookId, name, tree })
			.returning({ id: bookModel.id });
		return created.id;
	}

	// the editions using it are left without model
	deleteModel(bookId: string, modelId: string) {
		return this.db.transaction(async (tx) => {
			await tx
				.update(bookEdition)
				.set({ modelId: null })
				.where(and(eq(bookEdition.modelId, modelId), eq(bookEdition.bookId, bookId)));
			await tx.delete(bookModel).where(and(eq(bookModel.id, modelId), eq(bookModel.bookId, bookId)));
		});
	}

	// false when the book has no such edition
	async pushReading(bookId: string, editionId: string, { id, status }: { id: string; status: ReadingStatus }) {
		if (!(await this.findEdition(bookId, editionId))) {
			return false;
		}
		await this.db.insert(bookReading).values({ id, editionId, status });
		return true;
	}

	// false when the book has no such reading
	updateReading(bookId: string, reading: { id: string; status: ReadingStatus; details: ReadingDetails[] }) {
		return this.db.transaction(async (tx) => {
			const [updated] = await tx
				.update(bookReading)
				.set({ status: reading.status })
				.where(this.readingOfBook(bookId, reading.id))
				.returning({ id: bookReading.id });
			if (!updated) {
				return false;
			}
			// the entries are replaced as a whole
			await tx.delete(bookEntry).where(eq(bookEntry.readingId, reading.id));
			const { entries } = toEntries(reading.id, reading.details);
			if (entries.length) {
				await tx.insert(bookEntry).values(entries);
			}
			return true;
		});
	}

	// false when the book has no such reading
	async deleteReading(bookId: string, readingId: string) {
		const deleted = await this.db
			.delete(bookReading)
			.where(this.readingOfBook(bookId, readingId))
			.returning({ id: bookReading.id });
		return deleted.length > 0;
	}

	findAllSeries() {
		return this.db
			.select({ id: bookSeries.id, title: bookSeries.title })
			.from(bookSeries)
			.orderBy(asc(bookSeries.title));
	}

	// all the items of all the series: the trees are built from them (common/series.entity.ts)
	findAllSeriesItems() {
		return this.db
			.select({
				seriesId: bookSeriesItem.seriesId,
				position: bookSeriesItem.position,
				positionLabel: bookSeriesItem.positionLabel,
				memberId: bookSeriesItem.bookId,
				childSeriesId: bookSeriesItem.childSeriesId,
			})
			.from(bookSeriesItem);
	}

	async findSeries(id: string) {
		const [series] = await this.db
			.select({ id: bookSeries.id, title: bookSeries.title })
			.from(bookSeries)
			.where(eq(bookSeries.id, id));
		return series;
	}

	// how many of these books exist
	async countBooks(ids: string[]) {
		if (!ids.length) {
			return 0;
		}
		const [{ count }] = await this.db
			.select({ count: sql<number>`count(*)`.mapWith(Number) })
			.from(bookBook)
			.where(inArray(bookBook.id, [...new Set(ids)]));
		return count;
	}

	// how many of these series exist
	async countSeries(ids: string[]) {
		if (!ids.length) {
			return 0;
		}
		const [{ count }] = await this.db
			.select({ count: sql<number>`count(*)`.mapWith(Number) })
			.from(bookSeries)
			.where(inArray(bookSeries.id, [...new Set(ids)]));
		return count;
	}

	// The items are rewritten as a whole, positions 1..n in the given order.
	// undefined when updating an unknown series, else its id.
	saveSeries({ id, title, items }: { id?: string; title: string; items: SaveSeriesItem[] }) {
		return this.db.transaction(async (tx) => {
			let seriesId = id;
			if (seriesId) {
				const [updated] = await tx
					.update(bookSeries)
					.set({ title })
					.where(eq(bookSeries.id, seriesId))
					.returning({ id: bookSeries.id });
				if (!updated) {
					return undefined;
				}
				await renameNode(tx, seriesId, title);
				await tx.delete(bookSeriesItem).where(eq(bookSeriesItem.seriesId, seriesId));
			} else {
				seriesId = await createNode(tx, { type: "book_series", label: title });
				await tx.insert(bookSeries).values({ id: seriesId, title });
			}
			const savedId = seriesId;
			if (items.length) {
				await tx.insert(bookSeriesItem).values(
					items.map((item, i) => ({
						seriesId: savedId,
						position: i + 1,
						positionLabel: item.positionLabel,
						bookId: item.kind === "book" ? item.bookId : null,
						childSeriesId: item.kind === "series" ? item.seriesId : null,
					})),
				);
			}
			return seriesId;
		});
	}

	// through its node: its items go with it, and it leaves the series holding it (its books and sub-series stay)
	async deleteSeries(id: string) {
		await this.db.delete(coreNode).where(and(eq(coreNode.id, id), eq(coreNode.type, "book_series")));
	}

	private readingOfBook(bookId: string, readingId: string) {
		return and(
			eq(bookReading.id, readingId),
			inArray(
				bookReading.editionId,
				this.db.select({ id: bookEdition.id }).from(bookEdition).where(eq(bookEdition.bookId, bookId)),
			),
		);
	}
}

// an entity listed twice is credited once (the primary key is entity + role), with its first credited name
function uniqueCredits(credits: CreditFields[]) {
	const byEntity = new Map<string, CreditFields>();
	for (const credit of credits) {
		if (!byEntity.has(credit.entityId)) {
			byEntity.set(credit.entityId, credit);
		}
	}
	return [...byEntity.values()];
}
