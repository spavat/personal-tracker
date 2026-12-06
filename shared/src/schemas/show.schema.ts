import * as z from "zod";

import {
	OptionalPeriodQSSchema,
	PeriodQSSchema,
	SearchQSSchema,
	SortQSSchema,
	UUIDParamsSchema,
} from "./common.schema";
import { EntityKindSchema } from "./entity.schema";

//
// COMMON
//
export const GroupedByYearRequestSchema = z.object({
	groupByYear: z.preprocess((val) => {
		if (val === "true") return true;
		else return false;
	}, z.boolean().default(false)),
});
export const GroupedBySpectacleRequestSchema = z.object({
	groupBySpectacle: z.preprocess((val) => {
		if (val === "true") return true;
		else return false;
	}, z.boolean().default(false)),
});

//
// OBJECTS
//
export const ArtistSchema = z.object({
	id: z.uuid(),
	name: z.string().nonempty(),
});
export type Artist = z.infer<typeof ArtistSchema>;

export const PlaceSchema = z.object({
	id: z.uuid(),
	name: z.string().max(100).nonempty(),
	address: z.string(),
	country: z.string(),
	// An empty field of the form means no link
	link: z
		.url()
		.optional()
		.nullable()
		.or(z.literal("").transform(() => null)),
});
export type Place = z.infer<typeof PlaceSchema>;

// Name used before untilDate (exclusive, from 00:00)
export const PlaceFormerNameSchema = z.object({
	name: z.string().max(100).nonempty(),
	untilDate: z.iso.date(),
});
export type PlaceFormerName = z.infer<typeof PlaceFormerNameSchema>;

export const RoleSchema = z.object({
	id: z.uuid(),
	name: z.string(),
	main: z.boolean(),
	entityId: z.uuid(),
	status: z.string().nullish(),
	order: z.number(),
});

export const PerformanceSchema = z.object({
	id: z.uuid(),
	date: z.iso.datetime({ local: true }),
	canceled: z.boolean(),
	seat: z.string().max(45),
	placeId: z.uuid().nullish(),
	spectacleId: z.uuid(),
	casting_status: z.enum(["tbd", "unknown", "partial", "complete"]).default("tbd"),
	casting_origin: z.enum(["na", "program", "performance"]).default("na"),
	// one of the spectacle's media of kind poster
	posterId: z.uuid().nullable().optional(),
});
export type Performance = z.infer<typeof PerformanceSchema>;

export const RoleModelSchema = z.object({
	id: z.uuid(),
	name: z.string(),
	main: z.boolean(),
	entityId: z.uuid().optional().nullable(),
	order: z.number(),
});
export const ModelSchema = z.object({
	id: z.uuid(),
	name: z.string().max(100).nonempty(),
	spectacleId: z.uuid(),
	roles: z.array(RoleModelSchema),
});
export type Model = z.infer<typeof ModelSchema>;

export const WorkSchema = z.object({
	id: z.uuid(),
	name: z.string().max(100).nonempty(),
});

// in display order
export const CreativeCategorySchema = z.enum([
	"writing",
	"direction",
	"choreography",
	"music",
	"set",
	"costumes",
	"lighting",
	"sound",
	"video",
	"effects",
	"casting",
	"production",
	"other",
]);
export type CreativeCategory = z.infer<typeof CreativeCategorySchema>;

export const CreativeSchema = z.object({
	id: z.uuid(),
	entityId: z.uuid(),
	category: CreativeCategorySchema,
	label: z.string().trim().max(100).nonempty().nullable(),
	main: z.boolean(),
	order: z.number().int(),
});
export type Creative = z.infer<typeof CreativeSchema>;

export const SpectacleLinkSchema = z.object({
	label: z.string().max(100).nonempty(),
	url: z.url(),
});
export type SpectacleLink = z.infer<typeof SpectacleLinkSchema>;

export const SpectacleTypeSchema = z.enum([
	"musical",
	"musical-show",
	"theatre",
	"concert",
	"dance",
	"cabaret",
	"comedy",
	"opera",
	"circus",
	"other",
]);
export type SpectacleType = z.infer<typeof SpectacleTypeSchema>;

export const SpectacleSchema = z.object({
	id: z.uuid(),
	name: z.string().max(100).nonempty(),
	workId: z.uuid(),
	description: z.string().nullable().optional(),
	descriptionSource: z.url().nullable().optional(),
	links: z.array(SpectacleLinkSchema).optional(),
	// markdown
	tracklist: z.string().nullable().optional(),
	type: SpectacleTypeSchema.nullable(),
	tags: z.array(z.string()),
	models: z.array(ModelSchema).optional(),
});
export type Spectacle = z.infer<typeof SpectacleSchema>;

//
// VIEWS (read shapes: an entity looks the same in every response)
//
// name already resolved at the performance date
export const PlaceRefSchema = PlaceSchema.pick({ id: true, name: true, country: true });
export const SpectacleRefSchema = SpectacleSchema.pick({ id: true, name: true });
export const ArtistRefSchema = ArtistSchema.pick({ id: true, name: true });
export type ArtistRef = z.infer<typeof ArtistRefSchema>;

export const ArtistViewSchema = ArtistSchema.extend({
	picture: z.string().nullable(),
});
export type ArtistView = z.infer<typeof ArtistViewSchema>;

export const RoleViewSchema = RoleSchema.omit({ entityId: true }).extend({
	artist: ArtistRefSchema,
	picture: z.string().nullable(),
});
export type RoleView = z.infer<typeof RoleViewSchema>;

export const PerformanceViewSchema = PerformanceSchema.omit({ placeId: true, spectacleId: true }).extend({
	posterUrl: z.string().nullable(),
	place: PlaceRefSchema.nullable(),
	spectacle: SpectacleRefSchema,
	// present when the endpoint loads the cast
	roles: z.array(RoleViewSchema).optional(),
});
export type PerformanceView = z.infer<typeof PerformanceViewSchema>;

// a model role may have no artist yet
export const ModelRoleViewSchema = RoleModelSchema.omit({ entityId: true }).extend({
	artist: ArtistRefSchema.nullable(),
});
export type ModelRoleView = z.infer<typeof ModelRoleViewSchema>;

export const ModelViewSchema = ModelSchema.omit({ spectacleId: true }).extend({
	roles: z.array(ModelRoleViewSchema),
});
export type ModelView = z.infer<typeof ModelViewSchema>;

// the entity's kind: the edit form picks the entity among those of its kind
export const CreativeViewSchema = CreativeSchema.omit({ entityId: true }).extend({
	entity: ArtistRefSchema.extend({ kind: EntityKindSchema }),
});
export type CreativeView = z.infer<typeof CreativeViewSchema>;

//
// PERFORMANCE LIST
//
// Request
export const PerformanceListQuerystringRequestSchema = OptionalPeriodQSSchema.extend(SortQSSchema.shape);

//
// PERFORMANCE DETAILS
//
// Request
export const PerformanceDetailsParamsRequestSchema = z.object({
	performanceId: z.uuid(),
});
// Response
export const PerformanceDetailsResponseSchema = PerformanceViewSchema.extend({
	spectacle: SpectacleSchema.omit({ models: true }).extend({ models: z.array(ModelViewSchema) }),
});
export type PerformanceDetailsResponse = z.infer<typeof PerformanceDetailsResponseSchema>;

//
// PERFORMANCE: DELETE
//
export const DeletePerformanceParamsRequestSchema = UUIDParamsSchema;

const ItemOverviewSchema = z.object({
	nbPerformances: z.number(),
	nbSpectacles: z.number(),
});

export const PlaceListResponseSchema = z.array(PlaceSchema.extend(ItemOverviewSchema.shape));
export type PlaceListResponse = z.infer<typeof PlaceListResponseSchema.element>;

const StatsArtistPlaceSchema = ItemOverviewSchema.extend({
	// the date of the last performance, "" without one
	lastPerformance: z.iso.datetime({ local: true }).or(z.literal("")),
});

// grouped by spectacle, or a single group of every performance (no spectacle fields)
const PerformanceGroupSchema = <T extends z.ZodType>(performance: T) =>
	SpectacleSchema.omit({ models: true })
		.partial()
		.extend({ performances: z.array(performance) });

//
// ARTIST: DETAILS
//
// Request
export const ArtistDetailsParamsRequestSchema = UUIDParamsSchema;
export const ArtistDetailsQuerystringRequestSchema = GroupedBySpectacleRequestSchema;
// Response
export const ArtistDetailsResponseSchema = ArtistViewSchema.extend({
	// the entity's other fields, sent back unchanged when the artist is edited (PUT /entities/:id)
	kind: EntityKindSchema,
	sortName: z.string().nullable(),
	// with the role played by the artist
	groups: z.array(PerformanceGroupSchema(PerformanceViewSchema.extend({ role: z.string() }))),
	stats: StatsArtistPlaceSchema,
	// the roles of the spectacles' cast models (by spectacle), the ones a visitor may see
	models: z.array(
		z.object({
			id: z.uuid(),
			role: z.string().nullable(),
			model: z.string(),
			spectacle: z.object({ id: z.uuid(), name: z.string() }),
		}),
	),
	// the creative credits (by spectacle name, then category), the ones a visitor may see
	creatives: z.array(
		CreativeSchema.pick({ id: true, category: true, label: true }).extend({
			spectacle: z.object({ id: z.uuid(), name: z.string() }),
		}),
	),
});
export type ArtistDetailsResponse = z.infer<typeof ArtistDetailsResponseSchema>;

//
// PLACE: LIST
//
// Request
export const PlaceListQuerystringRequestSchema = SortQSSchema;

//
// PLACE: DETAILS
//
// Request
export const PlaceDetailsParamsRequestSchema = UUIDParamsSchema;
export const PlaceDetailsQuerystringRequestSchema = GroupedBySpectacleRequestSchema;
// Response
export const PlaceDetailsResponseSchema = PlaceSchema.extend({
	formerNames: z.array(PlaceFormerNameSchema),
	groups: z.array(PerformanceGroupSchema(PerformanceViewSchema)),
	stats: StatsArtistPlaceSchema,
});
export type PlaceDetailsResponse = z.infer<typeof PlaceDetailsResponseSchema>;

//
// PLACE: SAVE
//
// Request
export const SavePlaceBodyRequestSchema = PlaceSchema.omit({ id: true }).extend({
	formerNames: z
		.array(PlaceFormerNameSchema)
		.refine((names) => new Set(names.map((n) => n.untilDate)).size === names.length, {
			message: "Two former names cannot end on the same date",
		}),
});
// Response
export const SavePlaceResponseSchema = PlaceSchema.extend({
	formerNames: z.array(PlaceFormerNameSchema),
});

//
// PLACE: DELETE
//
export const DeletePlaceParamsRequestSchema = UUIDParamsSchema;

//
// MODEL: DETAILS
//
// Request
export const ModelDetailsParamsRequestSchema = UUIDParamsSchema;
// Response
export const ModelDetailsResponseSchema = ModelSchema.extend({
	spectacle: SpectacleSchema,
});
export type ModelDetailsResponse = z.infer<typeof ModelDetailsResponseSchema>;
//
// MODEL: SAVE
//
// Request
export const SaveModelBodyRequestSchema = ModelSchema.omit({ id: true }).extend({
	roles: z.array(RoleModelSchema.partial({ id: true })).nonempty(),
});
export type SaveModelBodyRequest = z.infer<typeof SaveModelBodyRequestSchema>;
// Response (without the roles: the front reloads the model)
export const SaveModelResponseSchema = ModelSchema.omit({ roles: true });

//
// MODEL: DELETE
//
export const DeleteModelParamsRequestSchema = UUIDParamsSchema;

//
// CASTING
//
// PUT /performances/:id/casting; a role with an id is kept, without one created
export const SaveCastingBodyRequestSchema = z.object({
	roles: z.array(RoleSchema.partial({ id: true })),
});
export type SaveCastingBodyRequest = z.infer<typeof SaveCastingBodyRequestSchema>;

//
// WORK: LIST
//
// Response
export const WorkListResponseSchema = z.array(WorkSchema);
export type WorkListResponse = z.infer<typeof WorkListResponseSchema>;

//
// WORK: GROUPED LIST
//
// Request
export const WorkGroupedListRequestSchema = GroupedByYearRequestSchema;
export type WorkGroupedListRequest = z.infer<typeof WorkGroupedListRequestSchema>;
// Response: one group per year (or a single "all" group), the ids of the groups, works and spectacles as strings
const GroupedPlaceSchema = PlaceRefSchema.extend({
	performances: z.array(PerformanceSchema.pick({ id: true, date: true, canceled: true })),
});
const GroupedSpectacleSchema = z.object({
	id: z.string(),
	name: z.string(),
	nbPerformances: z.number(),
	// a renamed place is listed once per name
	places: z.array(GroupedPlaceSchema),
});
const YearGroupSchema = z.object({
	id: z.string(),
	name: z.string(),
	nbPerformances: z.number(),
	nbSpectacles: z.number(),
});
export const WorkGroupedListResponseSchema = z.array(
	YearGroupSchema.extend({
		nbWorks: z.number(),
		works: z.array(
			z.object({
				id: z.string(),
				name: z.string(),
				nbPerformances: z.number(),
				nbSpectacles: z.number(),
				spectacles: z.array(GroupedSpectacleSchema),
			}),
		),
	}),
);
export type WorkGroupedListResponse = z.infer<typeof WorkGroupedListResponseSchema>;

//
// WORK: DETAILS
//
// Request
export const WorkDetailsParamsRequestSchema = UUIDParamsSchema;
// Response
export const WorkDetailsResponseSchema = WorkSchema.extend({
	spectacles: z.array(SpectacleSchema),
});
export type WorkDetailsResponse = z.infer<typeof WorkDetailsResponseSchema>;

//
// WORK: SAVE
//
// Request
export const SaveWorkBodyRequestSchema = WorkSchema.omit({ id: true });
//
// WORK: DELETE
//
export const DeleteWorkParamsRequestSchema = UUIDParamsSchema;

//
// SPECTACLE: LIST
//
// Response
export const SpectacleListResponseSchema = z.array(SpectacleSchema);
export type SpectacleListResponse = z.infer<typeof SpectacleListResponseSchema>;

//
// SPECTACLE: GROUPED LIST
//
// Request
export const SpectacleGroupedListRequestSchema = GroupedByYearRequestSchema;
export type SpectacleGroupedListRequest = z.infer<typeof SpectacleGroupedListRequestSchema>;
// Response
export const SpectacleGroupedListResponseSchema = z.array(
	YearGroupSchema.extend({ spectacles: z.array(GroupedSpectacleSchema) }),
);
export type SpectacleGroupedListResponse = z.infer<typeof SpectacleGroupedListResponseSchema>;

//
// SPECTACLE: DETAILS
//
// Request
export const SpectacleDetailsParamsRequestSchema = UUIDParamsSchema;
// Response
export const SpectacleDetailsResponseSchema = SpectacleSchema.omit({ models: true }).extend({
	performances: z.array(PerformanceViewSchema),
	models: z.array(ModelViewSchema),
	media: z.array(z.lazy(() => SpectacleMediaSchema)),
	// sorted by category (CreativeCategorySchema order), then order
	creatives: z.array(CreativeViewSchema),
});
export type SpectacleDetailsResponse = z.infer<typeof SpectacleDetailsResponseSchema>;

//
// SPECTACLE: SAVE
//
// Request
// left out = none; tags trimmed, lowercased, without empty values nor repeats, sorted
export const SaveSpectacleBodyRequestSchema = SpectacleSchema.omit({ id: true }).extend({
	type: SpectacleTypeSchema.nullable().default(null),
	tags: z
		.array(z.string().trim().toLowerCase())
		.default([])
		.transform((tags) => [...new Set(tags.filter(Boolean))].toSorted((a, b) => a.localeCompare(b))),
});

//
// SPECTACLE: TAGS
//
// Response: the tags already used, sorted
export const SpectacleTagsResponseSchema = z.array(z.string());
export type SpectacleTagsResponse = z.infer<typeof SpectacleTagsResponseSchema>;

//
// SPECTACLE: CREATIVES
//
// PUT /spectacles/:id/creatives replaces the whole team; a credit with an id is kept, without one created
export const SaveCreativesBodyRequestSchema = z.object({
	creatives: z.array(CreativeSchema.partial({ id: true })),
});
export type SaveCreativesBodyRequest = z.infer<typeof SaveCreativesBodyRequestSchema>;

//
// PERFORMANCE: SAVE
//
export const SavePerformanceBodyRequestSchema = z
	.object({
		// created along with the performance
		work: WorkSchema.omit({ id: true }).optional(),
		spectacle: SaveSpectacleBodyRequestSchema.partial({ workId: true }).optional(),
		place: PlaceSchema.omit({ id: true }).optional(),
		performance: PerformanceSchema.omit({ id: true }).partial({
			placeId: true,
			spectacleId: true,
		}),
	})
	.refine(
		({ spectacle, performance }) => {
			// needs a spectacle
			if (!performance.spectacleId && !spectacle?.name) {
				return false;
			}
			return true;
		},
		{
			message: "The performance needs a spectacle (performance.spectacleId or spectacle.name)",
			path: ["performance", "spectacleId"],
		},
	)
	.refine(
		({ spectacle, work, performance }) => {
			// a new spectacle needs a work
			if (!performance.spectacleId && !spectacle?.workId && !work?.name) {
				return false;
			}
			return true;
		},
		{
			message: "A new spectacle needs a work (spectacle.workId or work.name)",
			path: ["spectacle", "workId"],
		},
	)

	.refine(
		({ place, performance }) => {
			// needs a place
			if (!performance.placeId && !place?.name) {
				return false;
			}
			return true;
		},
		{
			message: "The performance needs a place (performance.placeId or place.name)",
			path: ["performance", "placeId"],
		},
	);
export type SavePerformanceBodyRequest = z.infer<typeof SavePerformanceBodyRequestSchema>;
// Response
export const SavePerformanceResponseSchema = PerformanceSchema;

//
// MEDIA
//
export const SpectacleMediaKindSchema = z.enum(["poster", "photo", "programme", "recording"]);
export type SpectacleMediaKind = z.infer<typeof SpectacleMediaKindSchema>;
export const MediaSchema = z.object({
	id: z.uuid(),
	label: z.string(),
	contentType: z.string(),
	url: z.string(),
});
export type Media = z.infer<typeof MediaSchema>;
export const SpectacleMediaSchema = MediaSchema.extend({
	kind: SpectacleMediaKindSchema,
});
export type SpectacleMedia = z.infer<typeof SpectacleMediaSchema>;
// Request
export const SpectacleMediaParamsRequestSchema = z.object({
	spectacleId: z.uuid(),
});
export const SpectacleMediaIdParamsRequestSchema = SpectacleMediaParamsRequestSchema.extend({
	mediaId: z.uuid(),
});
export const SpectacleMediaListQuerystringRequestSchema = z.object({
	kind: SpectacleMediaKindSchema.optional(),
});
const MediaFieldsSchema = z.object({
	label: z.string().max(100).default(""),
});
// source: data URI or remote URL of an image (stored as AVIF) or a PDF (stored as-is)
export const UploadMediaBodyRequestSchema = MediaFieldsSchema.extend({
	source: z.string().min(1),
	// recordings go through a signed direct upload (not available yet)
	kind: SpectacleMediaKindSchema.exclude(["recording"]).default("poster"),
});
export type UploadMediaBodyRequest = z.infer<typeof UploadMediaBodyRequestSchema>;
export const UpdateMediaBodyRequestSchema = MediaFieldsSchema;
export type UpdateMediaBodyRequest = z.infer<typeof UpdateMediaBodyRequestSchema>;
// every media of the owner, in the new order
export const ReorderMediaBodyRequestSchema = z.object({
	mediaIds: z.array(z.uuid()),
});
export type ReorderMediaBodyRequest = z.infer<typeof ReorderMediaBodyRequestSchema>;

//
// SEARCH
//
// Request
export const SearchQuerystringRequestSchema = SearchQSSchema;
// Response
export const SearchResponseSchema = z.array(
	z.object({
		type: z.enum(["spectacle", "artist", "place"]),
		id: z.uuid(),
		name: z.string(),
		// the number of performances (spectacles, artists)
		description: z.string().optional(),
		// places
		country: z.string().optional(),
	}),
);
export type SearchResponse = z.infer<typeof SearchResponseSchema>;

//
// REPORT
//
// Request
export const GetReportQuerystringRequestSchema = PeriodQSSchema;
// Response
const SpectacleDistributionSchema = z.object({
	name: z.string(),
	spectacles: z.number(),
	percent: z.number(),
});
export const GetReportResponseSchema = z.object({
	hasData: z.boolean(),
	stats: z.object({
		spectacles: z.number(),
		performances: z.number(),
		newSpectacles: z.number(),
		countryDistribution: z.array(
			z.object({
				code: z.string(),
				count: z.number(),
			}),
		),
		// the spectacles of the period, each once per value; type "" = not classified
		typeDistribution: z.array(SpectacleDistributionSchema),
		tagDistribution: z.array(SpectacleDistributionSchema),
	}),
	periodList: z.array(
		z.object({
			id: z.uuid(),
			rank: z.number(),
			name: z.string(),
			posterUrl: z.string().nullable(),
			isNew: z.boolean(),
			count: z.number(),
		}),
	),
	totalList: z.array(
		z.object({
			id: z.uuid(),
			rank: z.number(),
			move: z.enum(["up", "down", ""]),
			name: z.string(),
			posterUrl: z.string().nullable(),
			count: z.number(),
			added: z.number(),
			isNew: z.boolean(),
		}),
	),
});
export type GetReportResponse = z.infer<typeof GetReportResponseSchema>;
