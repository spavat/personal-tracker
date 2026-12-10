import * as z from "zod";

import { OptionalPeriodQSSchema, PeriodQSSchema, SearchQSSchema, UUIDParamsSchema } from "./common.schema";
import { EntityKindSchema } from "./entity.schema";

// An artist credited on an album (its "album artist" tag): a core entity of any kind
export const AlbumArtistSchema = z.object({
	entityId: z.uuid(),
	name: z.string(),
	kind: EntityKindSchema,
	creditedAs: z.string().nullable(),
	// the entity's portrait URL
	picture: z.string().nullable(),
});
export type AlbumArtist = z.infer<typeof AlbumArtistSchema>;
export const artistName = (artist: AlbumArtist) => artist.creditedAs ?? artist.name;

// "1997" or "1997-05-21"
export const ReleaseDateSchema = z.string().regex(/^\d{4}(-\d{2}-\d{2})?$/);

export const MusicAlbumSchema = z.object({
	id: z.uuid(),
	title: z.string(),
	releaseDate: ReleaseDateSchema.nullable(),
	duration: z.number(),
	genreId: z.uuid(),
	// the genre's name
	genre: z.string(),
	compilation: z.boolean(),
	artists: z.array(AlbumArtistSchema),
});
export type MusicAlbum = z.infer<typeof MusicAlbumSchema>;

// A listening of an album, with it
export const MusicListeningSchema = z.object({
	id: z.uuid(),
	date: z.iso.date(),
	// minutes listened when not the whole album (a partial listening), else null
	duration: z.number().nullable(),
	contextTags: z.array(z.string()),
	album: MusicAlbumSchema,
});
export type MusicListening = z.infer<typeof MusicListeningSchema>;
// The minutes of a listening: its own, else the whole album's
export const listeningDuration = (listening: Pick<MusicListening, "duration" | "album">) =>
	listening.duration ?? listening.album.duration;

// A genre, under a parent genre (its group in the stats) or none: two levels, a parent has no parent
export const MusicGenreSchema = z.object({
	id: z.uuid(),
	name: z.string(),
	parentId: z.uuid().nullable(),
	// the albums classified in it
	albumsCount: z.number(),
});
export type MusicGenre = z.infer<typeof MusicGenreSchema>;

export const MusicGenresResponse = z.array(MusicGenreSchema);

//
// GENRE SAVE
//
export const SaveGenreRequestSchema = z.object({
	name: z.string().trim().nonempty(),
	parentId: z.uuid().nullable(),
});
export type SaveGenreBody = z.infer<typeof SaveGenreRequestSchema>;

//
// GENRE DELETE
//
// Request
export const DeleteGenreParamsRequestSchema = UUIDParamsSchema;

//
// LISTENINGS
//
// Request
export const ListQuerystringRequestSchema = OptionalPeriodQSSchema;
// Response
export const ListResponseSchema = z.array(MusicListeningSchema);

// Request
export const DetailsParamsRequestSchema = UUIDParamsSchema;
// Response
export const DetailsResponseSchema = MusicListeningSchema;

// The fields of a listening (its album is not changed through it)
export const SaveListeningBodySchema = z.object({
	date: z.iso.date(),
	// empty: the whole album
	duration: z.number().int().positive().nullable(),
	contextTags: z.array(z.string().trim().nonempty()),
});
export type SaveListeningBody = z.infer<typeof SaveListeningBodySchema>;

// The fields of an album and its artists, in order
export const SaveAlbumBodySchema = z.object({
	title: z.string().trim().nonempty(),
	releaseDate: ReleaseDateSchema.nullable(),
	duration: z.number().int().positive(),
	genreId: z.uuid(),
	compilation: z.boolean(),
	artists: z
		.array(z.object({ entityId: z.uuid(), creditedAs: z.string().trim().nonempty().nullable() }))
		.min(1)
		.refine((artists) => new Set(artists.map(({ entityId }) => entityId)).size === artists.length, {
			message: "An artist is credited once",
		}),
});
export type SaveAlbumBody = z.infer<typeof SaveAlbumBodySchema>;

// A new listening: of an album already listened to (albumId), or of a new one (album), created with it
export const CreateListeningBodySchema = SaveListeningBodySchema.extend({
	albumId: z.uuid().optional(),
	album: SaveAlbumBodySchema.optional(),
}).refine(({ albumId, album }) => Boolean(albumId) !== Boolean(album), {
	message: "Either albumId or album",
});
export type CreateListeningBody = z.infer<typeof CreateListeningBodySchema>;

// Request
export const DeleteParamsRequestSchema = UUIDParamsSchema;
// Response
export type DeleteParamsRequest = z.infer<typeof DeleteParamsRequestSchema>;

//
// ALBUMS
//
// Request
export const SearchAlbumsQuerystringRequestSchema = SearchQSSchema;
// Response: most recently listened first
export const SearchAlbumsResponseSchema = z.array(MusicAlbumSchema);

// Request
export const AlbumParamsRequestSchema = UUIDParamsSchema;
// Response: the album and its listenings, most recent first
export const AlbumDetailsResponseSchema = MusicAlbumSchema.extend({
	listenings: z.array(MusicListeningSchema.omit({ album: true })),
});
export type AlbumDetails = z.infer<typeof AlbumDetailsResponseSchema>;

//
// ENTITY ALBUMS
//
// Request
export const EntityAlbumsParamsRequestSchema = z.object({ entityId: z.uuid() });
// Response: the albums the entity is an artist of, most recently listened first
export const EntityAlbumSchema = MusicAlbumSchema.extend({
	listeningsCount: z.number(),
	lastListening: z.iso.date(),
});
export const EntityAlbumsResponseSchema = z.array(EntityAlbumSchema);
export type EntityAlbum = z.infer<typeof EntityAlbumSchema>;

//
// STATS
//
const ItemStatsSchema = z.object({
	name: z.string(),
	key: z.string(),
	duration: z.number(),
	details: z.array(
		z.object({
			name: z.string(),
			key: z.string(),
			duration: z.number(),
			count: z.number(),
		}),
	),
});
// Request
export const StatsQuerystringRequestSchema = OptionalPeriodQSSchema.required({ from: true, to: true });

// Response
export const StatsResponseSchema = z.object({
	monthsDistribution: z.array(ItemStatsSchema),
	genresDistribution: z.array(ItemStatsSchema),
	releaseYearsDistribution: z.array(ItemStatsSchema),
	totalDuration: z.number(),
	nbListenings: z.number(),
	nbDays: z.number(),
	averageDurationPerDay: z.number(),
	inProgress: z.boolean(),
});
export type StatsResponse = z.infer<typeof StatsResponseSchema>;

//
// FORTNIGHT STATS
//
// Response
export const FortnightStatsResponseSchema = z.array(
	z.object({
		date: z.iso.date(),
		duration: z.number(),
	}),
);
export type FortnightStatsRespons = z.infer<typeof FortnightStatsResponseSchema>;

//
// REPORT
//
const ArtistItem = z.object({
	name: z.string(),
	duration: z.number(),
});
// Request
export const GetReportQuerystringRequestSchema = PeriodQSSchema;
// Response
export const GetReportResponseSchema = z.object({
	hasData: z.boolean(),
	stats: z.object({
		averageDurationByDay: z.number(),
		totalDuration: z.number(),
		artistsCount: z.number(),
		albumsCount: z.number(),
		uniqueDaysCount: z.number(),
		periodDaysCount: z.number(),
	}),
	artists: z.array(ArtistItem.extend({ picture: z.string().nullable() })),
	months: z.array(z.object({ month: z.string(), duration: z.number() })),
	releaseYears: z.array(z.object({ year: z.string().nullable(), duration: z.number() })),
	genres: z.array(
		z.object({
			name: z.string(),
			duration: z.number(),
			artists: z.array(ArtistItem),
		}),
	),
});
export type GetReportResponse = z.infer<typeof GetReportResponseSchema>;
