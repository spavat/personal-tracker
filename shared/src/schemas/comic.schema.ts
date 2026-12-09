import * as z from "zod";

import { CreditSchema, SaveCreditSchema } from "./book.schema";
import { GenericListSchema, LanguageCodeSchema, PeriodQSSchema, UUIDParamsSchema } from "./common.schema";

// Comic: manga, US comics, bandes dessinées and webtoons. A work has editions (language, publisher, format…);
// each reading is one unit (volume, chapter, issue, episode) read on a day on an edition.
// See .scratch/comic/spec.md

// ENUMERATIONS
export const ComicKindSchema = z.enum(["manga", "comic", "bd", "webtoon"]);
export type ComicKind = z.infer<typeof ComicKindSchema>;

// the manga readership: only a manga has one
export const DemographicSchema = z.enum(["shonen", "seinen", "shojo", "josei", "kodomo"]);
export type Demographic = z.infer<typeof DemographicSchema>;

export const ComicStatusSchema = z.enum(["in-progress", "complete", "abandoned"]);
export type ComicStatus = z.infer<typeof ComicStatusSchema>;

export const EditionFormatSchema = z.enum(["print", "digital", "scan"]);
export type EditionFormat = z.infer<typeof EditionFormatSchema>;

export const ReadingUnitSchema = z.enum(["volume", "chapter", "issue", "episode"]);
export type ReadingUnit = z.infer<typeof ReadingUnitSchema>;

// author = story and art
export const ContributorRoleSchema = z.enum(["author", "writer", "artist", "colorist"]);
export type ContributorRole = z.infer<typeof ContributorRoleSchema>;

// BUSINESS OBJECTS
// a credit on the work, in its role's order
export const ContributorSchema = CreditSchema.extend({ role: ContributorRoleSchema });
export type Contributor = z.infer<typeof ContributorSchema>;

const PublisherSchema = z.object({ id: z.uuid(), name: z.string() }).nullable();

export const ReadingSchema = z.object({
	id: z.uuid(),
	editionId: z.uuid(),
	unit: ReadingUnitSchema,
	// "01", "1180", "One-shot"
	number: z.string(),
	title: z.string().nullable(),
	date: z.iso.date(),
	tags: z.array(z.string()),
	created: z.iso.datetime({ local: true }),
});
export type Reading = z.infer<typeof ReadingSchema>;

export const EditionSchema = z.object({
	id: z.uuid(),
	// localized title, the work's when null
	title: z.string().nullable(),
	// "Perfect Edition", "Intégrale"
	name: z.string().nullable(),
	// an ISO 639-1 code (checked on save only: a stored value never breaks a read)
	language: z.string(),
	// the publisher read (Glénat, Panini Comics)
	publisher: PublisherSchema,
	format: EditionFormatSchema.nullable(),
	// MangaPlus, Izneo, Webtoon…
	platform: z.string().nullable(),
	translators: z.array(CreditSchema),
	// oldest first
	readings: z.array(ReadingSchema),
});
export type Edition = z.infer<typeof EditionSchema>;

const SeriesRefSchema = z.object({ id: z.uuid(), title: z.string() });

// A series the work is directly in: its order in it, the only displayed value ("1", "Colored"…), and the series
// holding that one
export const WorkSeriesSchema = SeriesRefSchema.extend({
	position: z.number().int(),
	positionLabel: z.string().nullable(),
	parents: z.array(SeriesRefSchema),
});
export type WorkSeries = z.infer<typeof WorkSeriesSchema>;

export const WorkSchema = z.object({
	id: z.uuid(),
	kind: ComicKindSchema,
	title: z.string().nonempty(),
	// another known title (the English one of a manga…)
	altTitle: z.string().nullable(),
	demographic: DemographicSchema.nullable(),
	genres: z.array(z.string()),
	status: ComicStatusSchema,
	// the original publisher (Shūeisha, Marvel, Dupuis)
	publisher: PublisherSchema,
	contributors: z.array(ContributorSchema),
	// named after their site on display
	links: z.array(z.url()),
	// the URL of the cover (2:3, served by the images proxy)
	cover: z.string().nullable(),
	// the first created first
	editions: z.array(EditionSchema),
	// by title
	series: z.array(WorkSeriesSchema),
});
export type Work = z.infer<typeof WorkSchema>;

// ENDPOINT SCHEMAS
// A work in lists: the dates are null for a work without readings (in the period). `readings` only with
// `withReadings`, oldest first, in the period.
export const WorkOverviewSchema = WorkSchema.omit({ editions: true, series: true }).extend({
	firstReadingDate: z.iso.date().nullable(),
	lastReadingDate: z.iso.date().nullable(),
	latestReadingCreated: z.iso.datetime({ local: true }).nullable(),
	readings: z.array(ReadingSchema).optional(),
});
export type WorkOverview = z.infer<typeof WorkOverviewSchema>;
export const WorkListResponseSchema = z.array(WorkOverviewSchema);

export const WorkListRequestSchema = GenericListSchema.extend({
	withReadings: z.preprocess((val) => val === "true", z.boolean().default(false)),
});
export const WorkParamsSchema = UUIDParamsSchema;
export const EditionParamsSchema = z.object({ id: z.uuid(), editionId: z.uuid() });
export const ReadingParamsSchema = z.object({ id: z.uuid(), readingId: z.uuid() });

//
// SERIES: works and sub-series (series of their own, possibly in several parents), in a free order, each with a
// free label, like the book series. The reading order over the whole tree ("#n") is computed.
//
export const SeriesSchema = SeriesRefSchema.extend({
	// in the whole tree
	nbWorks: z.number(),
	parents: z.array(SeriesRefSchema),
});
export type Series = z.infer<typeof SeriesSchema>;
export const SeriesParamsSchema = UUIDParamsSchema;

export type SeriesTreeItem =
	| { kind: "work"; positionLabel: string | null; readingOrder: number; work: WorkOverview }
	| { kind: "series"; positionLabel: string | null; series: { id: string; title: string }; items: SeriesTreeItem[] };
// recursive: a sub-series holds its own items
export const SeriesTreeItemSchema: z.ZodType<SeriesTreeItem> = z.lazy(() =>
	z.discriminatedUnion("kind", [
		z.object({
			kind: z.literal("work"),
			positionLabel: z.string().nullable(),
			readingOrder: z.number(),
			work: WorkOverviewSchema,
		}),
		z.object({
			kind: z.literal("series"),
			positionLabel: z.string().nullable(),
			series: SeriesRefSchema,
			items: z.array(SeriesTreeItemSchema),
		}),
	]),
);
export const SeriesDetailsSchema = SeriesRefSchema.extend({
	parents: z.array(SeriesRefSchema),
	items: z.array(SeriesTreeItemSchema),
});
export type SeriesDetails = z.infer<typeof SeriesDetailsSchema>;

//
// SAVE
//
const orNull = z
	.string()
	.trim()
	.transform((value) => value || null)
	.nullable()
	.default(null);

// PUT /works/:id
export const SaveWorkRequestSchema = z
	.object({
		kind: ComicKindSchema,
		title: z.string().trim().nonempty(),
		altTitle: orNull,
		demographic: DemographicSchema.nullable().default(null),
		// trimmed, the empty values and the repeats dropped
		genres: z
			.array(z.string().trim())
			.default([])
			.transform((genres) => [...new Set(genres.filter(Boolean))]),
		status: ComicStatusSchema,
		// an organization
		publisherId: z.uuid().nullable().default(null),
		// persons, in each role's order
		contributors: z.array(SaveCreditSchema.extend({ role: ContributorRoleSchema })).default([]),
		links: z.array(z.url()).default([]),
		// the URL given by the server = unchanged, another URL or a data URI = new cover, null = no cover
		cover: z.string().trim().nullable().default(null),
	})
	.refine(({ kind, demographic }) => demographic === null || kind === "manga", {
		path: ["demographic"],
		message: "Only a manga has a demographic",
	});
export type SaveWorkRequest = z.infer<typeof SaveWorkRequestSchema>;

// POST /works/:id/editions, PUT /works/:id/editions/:editionId
export const SaveEditionRequestSchema = z.object({
	title: orNull,
	name: orNull,
	language: LanguageCodeSchema,
	publisherId: z.uuid().nullable().default(null),
	format: EditionFormatSchema.nullable().default(null),
	platform: orNull,
	translators: z.array(SaveCreditSchema).default([]),
});
export type SaveEditionRequest = z.infer<typeof SaveEditionRequestSchema>;

const SaveReadingFieldsSchema = z.object({
	unit: ReadingUnitSchema,
	number: z.string().trim().nonempty(),
	title: orNull,
	date: z.iso.date(),
	tags: z
		.array(z.string().trim())
		.default([])
		.transform((tags) => tags.filter(Boolean)),
});

// POST /works/:id/readings, PUT /works/:id/readings/:readingId (may move it to another edition of the work)
export const SaveReadingRequestSchema = SaveReadingFieldsSchema.extend({ editionId: z.uuid() });
export type SaveReadingRequest = z.infer<typeof SaveReadingRequestSchema>;

// POST /works: the work, with an optional first edition, and a first reading on it
export const CreateWorkRequestSchema = z
	.object({
		work: SaveWorkRequestSchema,
		edition: SaveEditionRequestSchema.nullable().default(null),
		reading: SaveReadingFieldsSchema.nullable().default(null),
	})
	.refine(({ edition, reading }) => !reading || edition, {
		path: ["reading"],
		message: "A reading needs an edition",
	});
export type CreateWorkRequest = z.infer<typeof CreateWorkRequestSchema>;

// POST /series, PUT /series/:id: the direct items of the series, in their order (positions 1..n)
const positionLabel = z.string().trim().nonempty().nullable();
export const SaveSeriesItemSchema = z.discriminatedUnion("kind", [
	z.object({ kind: z.literal("work"), workId: z.uuid(), positionLabel }),
	z.object({ kind: z.literal("series"), seriesId: z.uuid(), positionLabel }),
]);
export type SaveSeriesItem = z.infer<typeof SaveSeriesItemSchema>;
export const SaveSeriesRequestSchema = z.object({
	title: z.string().trim().nonempty(),
	items: z.array(SaveSeriesItemSchema),
});
export type SaveSeriesRequest = z.infer<typeof SaveSeriesRequestSchema>;

//
// ENTITY
//
// An entity's credits on the works: on the work (its contributor roles, its original publisher) or on one of its
// editions (translator, publisher)
export const EntityComicRoleSchema = z.enum(["author", "writer", "artist", "colorist", "translator", "publisher"]);
export type EntityComicRole = z.infer<typeof EntityComicRoleSchema>;
export const EntityWorksParamsRequestSchema = z.object({ entityId: z.uuid() });
export const EntityWorksResponseSchema = z.array(
	z.object({ role: EntityComicRoleSchema, works: z.array(WorkOverviewSchema) }),
);
export type EntityWorksResponse = z.infer<typeof EntityWorksResponseSchema>;

//
// REPORT (a year's wrapped)
//
// The readings are compared in chapter-equivalents (`weight`): a volume weighs 10, a chapter, an issue or an episode 1.
// A reading read again counts again.
export const ReportRequestSchema = PeriodQSSchema;

// the readings by unit
export const UnitCountsSchema = z.object({
	volume: z.number(),
	chapter: z.number(),
	issue: z.number(),
	episode: z.number(),
});
export type UnitCounts = z.infer<typeof UnitCountsSchema>;

// a share of the weight, as a rounded percent; sorted by weight, then name
const WeightShareSchema = z.object({ name: z.string(), weight: z.number(), percent: z.number() });

export const ReportResponseSchema = z.object({
	summary: z.object({
		units: UnitCountsSchema,
		// the distinct works read
		works: z.number(),
		// the days with at least one reading
		days: z.number(),
	}),
	kindDistribution: z.array(WeightShareSchema),
	// the manga only, a percent of their weight; "" = no demographic
	demographicDistribution: z.array(WeightShareSchema),
	// the language of the edition read
	languageDistribution: z.array(WeightShareSchema),
	// by weight, then title
	works: z.array(
		z.object({
			id: z.uuid(),
			title: z.string(),
			kind: ComicKindSchema,
			cover: z.string().nullable(),
			status: ComicStatusSchema,
			// the language read the most in the period
			language: z.string(),
			weight: z.number(),
			units: UnitCountsSchema,
		}),
	),
});
export type ReportResponse = z.infer<typeof ReportResponseSchema>;
