import * as z from "zod";

import { CreditSchema, SaveCreditSchema } from "./book.schema";
import { OptionalPeriodQSSchema, PeriodQSSchema, SearchQSSchema, SortQSSchema } from "./common.schema";
import { EntityKindSchema } from "./entity.schema";

//
// OBJECTS
//
// Where a play happened (store launcher, console, device…)
export const GameOriginSchema = z.enum([
	"steam",
	"steam-deck",
	"gog",
	"epic",
	"battle-net",
	"ubisoft-connect",
	"riot",
	"itch-io",
	"executable",
	"ps5",
	"switch",
	"other",
]);
export type GameOrigin = z.infer<typeof GameOriginSchema>;

// Stores with a playtime connector
export const GameStoreSchema = z.enum(["steam", "gog", "epic"]);
export type GameStore = z.infer<typeof GameStoreSchema>;

// A catch-up play holds the playtime a store recorded before the import. It is dated by the game's last session
// (Steam, GOG), else its acquisition (Epic gives no session date), else CATCH_UP_DATE when the store knows neither.
// It only dates the game (sort, last play): the period views (history, calendar, stats) leave it out.
export const GameCatchUpSchema = z.enum(["last-session", "acquired", "last-achievement", "unknown"]);
export type GameCatchUp = z.infer<typeof GameCatchUpSchema>;
export const CATCH_UP_DATE = "1900-01-01";

export const GameStatusSchema = z.enum(["in-progress", "paused", "complete", "abandoned"]);
export type GameStatus = z.infer<typeof GameStatusSchema>;

export const GameContributorRoleSchema = z.enum(["developer", "publisher", "music", "writer", "director"]);
export type GameContributorRole = z.infer<typeof GameContributorRoleSchema>;
// An entity credited on a game (developer, publisher…), in credit order within its role; its kind tells a studio from
// a solo developer
export const GameContributorSchema = CreditSchema.extend({ kind: EntityKindSchema, role: GameContributorRoleSchema });
export type GameContributor = z.infer<typeof GameContributorSchema>;

export const GamePlaySchema = z.object({
	id: z.uuidv4(),
	date: z.iso.date(),
	duration: z.number().optional(),
	comment: z.string().optional(),
	created: z.iso.datetime({ local: true }).optional(),
	origin: GameOriginSchema.optional(),
	// written by the store sync; a manual edit turns it into a manual play
	auto: z.boolean().optional(),
	// the import's catch-up of a store: what its date is
	catchUp: GameCatchUpSchema.optional(),
});
export type GamePlay = z.infer<typeof GamePlaySchema>;

export const GameSchema = z.object({
	id: z.uuidv4(),
	name: z.string().nonempty(),
	status: GameStatusSchema.nullable(),
	contributors: z.array(GameContributorSchema),
	// the game's id in each store it is owned on
	storeIds: z
		.object({
			steam: z.string(),
			gog: z.string(),
			epic: z.string(),
			battleNet: z.string(),
			ubisoftConnect: z.string(),
		})
		.partial()
		.optional(),
	// small banner (184x69) and title image (460x215)
	capsule: z.string().optional(),
	header: z.string().optional(),
	genre: z.string().nullable(),
	subgenres: z.array(z.string()),
	plays: z.array(GamePlaySchema),
});
export type Game = z.infer<typeof GameSchema>;

// the game list: without the plays, latestPlayDate null for a game never played
export const GameWithOverviewSchema = GameSchema.omit({ plays: true }).extend({
	latestPlayDate: z.iso.date().nullable(),
	playCount: z.number(),
	totalDuration: z.number(),
});
export type GameWithOverview = z.infer<typeof GameWithOverviewSchema>;

//
// LIST GAMES
//
export const GameListQuerystringRequestSchema = SortQSSchema.extend(SearchQSSchema.shape);

//
// GAMES OF AN ENTITY (its page), last played first
//
export const EntityGamesParamsRequestSchema = z.object({ entityId: z.uuid() });

//
// LIST PLAYS
//
export const PlayListQuerystringRequestSchema = OptionalPeriodQSSchema;
// Response: the games played in the period, with those plays only
export const PlayListResponseSchema = z.array(GameSchema.extend({ latestPlayDate: z.iso.date() }));
export type GameWithPlays = z.infer<typeof PlayListResponseSchema.element>;

//
// REPORT (a year's wrapped), from the plays of the period (catch-ups left out)
//
// Request
export const GameReportRequestSchema = PeriodQSSchema;
// Response
const TimeShareSchema = z.object({ name: z.string(), minutes: z.number(), percent: z.number() });
export const GameReportResponseSchema = z.object({
	summary: z.object({ minutes: z.number(), games: z.number(), days: z.number() }),
	// "" = plays without an origin
	platformDistribution: z.array(TimeShareSchema),
	// "" = games without a genre; a game has one genre: the percents add up to 100
	genreDistribution: z.array(TimeShareSchema),
	monthDistribution: z.array(z.object({ month: z.number(), minutes: z.number() })),
	// by time, the most first
	games: z.array(z.object({ id: z.string(), name: z.string(), header: z.string().nullable(), minutes: z.number() })),
});
export type GameReportResponse = z.infer<typeof GameReportResponseSchema>;

//
// DETAILS GAME
//
export const DetailsGameParamsRequestSchema = z.object({
	id: z.uuid(),
});

//
// SAVE
//
// Request
// POST /games (with an optional first play), PUT /games/:id (the play is ignored)
export const GameSaveBodyRequestSchema = z.object({
	game: GameSchema.omit({ id: true, plays: true, contributors: true, genre: true, subgenres: true })
		.extend({
			contributors: z.array(SaveCreditSchema.extend({ role: GameContributorRoleSchema })).default([]),
			// "" = none
			genre: z
				.string()
				.trim()
				.transform((genre) => genre || null)
				.nullable()
				.default(null),
			// trimmed, the empty values and the repeats dropped (the first kept: the order matters)
			subgenres: z
				.array(z.string().trim())
				.default([])
				.transform((values) => [...new Set(values.filter(Boolean))]),
		})
		.refine(({ genre, subgenres }) => genre !== null || subgenres.length === 0, {
			path: ["subgenres"],
			message: "A subgenre needs a genre",
		}),
	play: GamePlaySchema.omit({ id: true }).optional(),
});
export type GameSaveBodyRequestType = z.infer<typeof GameSaveBodyRequestSchema>;
export const GameParamsRequestSchema = z.object({ id: z.uuid() });

// POST /games/:gameId/plays, PUT /games/:gameId/plays/:playId
export const GamePlaySaveBodyRequestSchema = GamePlaySchema.omit({ id: true });
export type GamePlaySaveBodyRequestType = z.infer<typeof GamePlaySaveBodyRequestSchema>;
export const GamePlayParamsRequestSchema = z.object({ gameId: z.uuid() });

//
// TAXONOMY: the values the games already use, suggested by the game form
//
export const GameTaxonomyResponseSchema = z.object({
	// sorted by name, each with the subgenres used under it
	genres: z.array(z.object({ genre: z.string(), subgenres: z.array(z.string()) })),
});
export type GameTaxonomyResponse = z.infer<typeof GameTaxonomyResponseSchema>;

//
// DELETE
//
// Request
export const GameDeleteParamsRequestSchema = z.object({
	gameId: z.uuid(),
	playId: z.uuid(),
});
export type GameDeleteParamsRequestType = z.infer<typeof GameDeleteParamsRequestSchema>;

//
// STORE SYNC
//
export const GameSyncStoreParamsSchema = z.object({ store: GameStoreSchema });
export const GameSyncReplayParamsSchema = z.object({ store: GameStoreSchema, day: z.iso.date() });
export const GameSyncRunBodySchema = z.object({ store: GameStoreSchema.optional() }).nullish();
export const GameMergeBodySchema = z.object({ keepId: z.uuid(), removeId: z.uuid() });
export type GameMergeBody = z.infer<typeof GameMergeBodySchema>;
export const GameMergeResponseSchema = z.object({ id: z.string() });

// game picture served by /images/game/:id/:field
export const GameImageParamsSchema = z.object({ id: z.uuid(), field: z.enum(["capsule", "header"]) });

// a store game in the initial import preview; no game = it will be created
export const GameImportRowSchema = z.object({
	storeGameId: z.string(),
	origin: GameOriginSchema,
	name: z.string(),
	storeMinutes: z.number(),
	recordedMinutes: z.number(),
	catchUp: z.number(),
	// date the catch-up will have, and where it comes from
	date: z.iso.date(),
	dateKind: GameCatchUpSchema,
	game: z.object({ id: z.string(), name: z.string() }).optional(),
});
export type GameImportRow = z.infer<typeof GameImportRowSchema>;
export const GameImportPreviewResponseSchema = z.array(GameImportRowSchema);

export const GameImportResponseSchema = z.object({
	games: z.number(),
	created: z.number(),
	catchUpMinutes: z.number(),
});

export const GameSyncRunResponseSchema = z.array(
	z.object({
		store: GameStoreSchema,
		status: z.enum(["ok", "error", "baseline"]),
		plays: z.number(),
		minutes: z.number(),
		error: z.string().optional(),
	}),
);

export const GameReplayResponseSchema = z.object({ plays: z.number(), minutes: z.number() });

export const GameSyncSnapshotSchema = z.object({
	id: z.string(),
	kind: z.enum(["import", "run"]),
	fetchedAt: z.string(),
	day: z.iso.date(),
	status: z.enum(["ok", "error"]),
	error: z.string().optional(),
	// its day can be rebuilt from the kept snapshots
	replayable: z.boolean(),
});
export type GameSyncSnapshot = z.infer<typeof GameSyncSnapshotSchema>;

export const GameSyncStatusResponseSchema = z.object({
	stores: z.array(
		z.object({
			store: GameStoreSchema,
			configured: z.boolean(),
			linkedGames: z.number(),
			// most recent first, last 30 days
			snapshots: z.array(GameSyncSnapshotSchema),
			// Epic: the refresh token's end, after which `legendary auth` + the seed script are needed again
			tokenExpiresAt: z.string().optional(),
		}),
	),
	// games whose names match: candidates for a merge
	duplicates: z.array(z.array(z.object({ id: z.string(), name: z.string(), storeIds: GameSchema.shape.storeIds }))),
	// the latest fetch of a configured store failed
	lastRunFailed: z.boolean(),
});
export type GameSyncStatus = z.infer<typeof GameSyncStatusResponseSchema>;
