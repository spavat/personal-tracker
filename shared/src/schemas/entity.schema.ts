import * as z from "zod";

import { ExternalIdsSchema, ExternalSourceSchema, SearchQSSchema, SortQSSchema } from "./common.schema";

// People, groups and organizations shared by every module (authors, translators, publishers, artists…), and works
// credited as such (a soundtrack's movie, a cast recording's show, a compilation series). `unknown`: not known to be a
// person or a group yet (most music artists).
export const EntityKindSchema = z.enum(["person", "group", "organization", "work", "unknown"]);
export type EntityKind = z.infer<typeof EntityKindSchema>;
// what a `work` entity is
export const EntityWorkMediumSchema = z.enum(["show", "movie", "game", "series", "compilation"]);
export type EntityWorkMedium = z.infer<typeof EntityWorkMediumSchema>;

export const EntitySchema = z.object({
	id: z.uuid(),
	kind: EntityKindSchema,
	name: z.string().trim().nonempty(),
	sortName: z.string().trim().nonempty().nullable(),
	realName: z.string().trim().nonempty().nullable(),
	picture: z.string().nullable(),
	// no portrait to be found: left out of the entities to complete; false once it has one
	noPicture: z.boolean(),
	urls: z.array(z.url()),
	medium: EntityWorkMediumSchema.nullable(),
});
export type Entity = z.infer<typeof EntitySchema>;

//
// LIST
//
export const EntityListQuerystringRequestSchema = SearchQSSchema.extend({
	kind: EntityKindSchema.optional(),
});
export const EntityListResponseSchema = z.array(EntitySchema);

//
// SAVE
//
// Creates the entity when no id is given. Another kind on update moves the entity to it (its credits are kept, the
// fields of its former kind are lost).
// `picture`: the URL given by the server or left out = unchanged, another URL or a data URI = new portrait,
// null = no portrait. `noPicture`: left out = unchanged, ignored with a portrait. `medium` is ignored on another kind than `work`. `externalIds` (its Deezer artist, its
// Wikidata item): left out = unchanged, given = replaces them all.
export const SaveEntityBodyRequestSchema = EntitySchema.omit({ id: true }).extend({
	sortName: EntitySchema.shape.sortName.default(null),
	medium: EntitySchema.shape.medium.default(null),
	realName: EntitySchema.shape.realName.default(null),
	picture: EntitySchema.shape.picture.optional(),
	noPicture: EntitySchema.shape.noPicture.optional(),
	urls: EntitySchema.shape.urls.default([]),
	externalIds: ExternalIdsSchema.optional(),
});
export type SaveEntityBody = z.infer<typeof SaveEntityBodyRequestSchema>;
export const SaveEntityResponseSchema = EntitySchema;
export const EntityParamsRequestSchema = z.object({ id: z.uuid() });

//
// COMPLETION: the entities to complete (see .scratch/entity-completion/spec.md)
//
// unknown: of kind `unknown`; picture: of another kind, without portrait
export const EntityCompletionListSchema = z.enum(["unknown", "picture"]);
export type EntityCompletionList = z.infer<typeof EntityCompletionListSchema>;
export const EntityCompletionQuerystringRequestSchema = z.object({ list: EntityCompletionListSchema });
export const EntityCompletionItemSchema = EntitySchema.extend({ externalIds: ExternalIdsSchema });
export type EntityCompletionItem = z.infer<typeof EntityCompletionItemSchema>;
export const EntityCompletionResponseSchema = z.array(EntityCompletionItemSchema);

// The pictures found for a name, one source per call (see .scratch/entity-portrait-picker/spec.md): a slow or refusing
// source doesn't hold the others. `id`: the entity's external id in that source once picked; `detail`: what tells
// namesakes apart (Deezer's fan count, TMDB's known works, Wikidata's description); `thumbnail`: a smaller image for the tile.
export const PictureSourceSchema = ExternalSourceSchema.extract(["deezer", "discogs", "tmdbPerson", "wikidata"]);
export type PictureSource = z.infer<typeof PictureSourceSchema>;
export const PictureSuggestionsParamsRequestSchema = z.object({ source: PictureSourceSchema });
export const PictureSuggestionsQuerystringRequestSchema = z.object({ name: z.string().trim().nonempty() });
export const PictureSuggestionSchema = z.object({
	id: z.string(),
	name: z.string(),
	detail: z.string().nullable(),
	picture: z.url(),
	thumbnail: z.url(),
	link: z.url(),
});
export type PictureSuggestion = z.infer<typeof PictureSuggestionSchema>;
export const PictureSuggestionsResponseSchema = z.array(PictureSuggestionSchema);

//
// DIRECTORY
//
// Every entity with what it is credited for, module by module: the distinct works (a book with two roles counts once
// in `books`) and the works of each role. A visitor only sees the entities with a visible credit, and only those
// credits are counted.
export const EntityDirectoryItemSchema = EntitySchema.extend({
	// on the book (author, illustrator, preface) or on one of its editions (translator, publisher)
	book: z.object({
		books: z.number(),
		author: z.number(),
		illustrator: z.number(),
		preface: z.number(),
		translator: z.number(),
		publisher: z.number(),
	}),
	// on the work (author, writer, artist, colorist, original publisher) or on one of its editions (translator, publisher)
	comic: z.object({
		works: z.number(),
		author: z.number(),
		writer: z.number(),
		artist: z.number(),
		colorist: z.number(),
		translator: z.number(),
		publisher: z.number(),
	}),
	// spectacles: through a performance or a cast model
	show: z.object({ spectacles: z.number(), performances: z.number() }),
	program: z.object({ programs: z.number(), host: z.number(), producer: z.number(), network: z.number() }),
	episode: z.object({ episodes: z.number(), host: z.number(), guest: z.number(), interviewee: z.number() }),
	// the albums it is an artist of
	music: z.object({ albums: z.number() }),
	game: z.object({
		games: z.number(),
		developer: z.number(),
		publisher: z.number(),
		music: z.number(),
		writer: z.number(),
		director: z.number(),
	}),
});
export type EntityDirectoryItem = z.infer<typeof EntityDirectoryItemSchema>;
// one entity: with its external ids (the form sends them back)
export const EntityDetailsSchema = EntityDirectoryItemSchema.extend({ externalIds: ExternalIdsSchema });
export type EntityDetails = z.infer<typeof EntityDetailsSchema>;
export const EntityDirectoryQuerystringRequestSchema = SortQSSchema.extend(SearchQSSchema.shape);
export const EntityDirectoryResponseSchema = z.array(EntityDirectoryItemSchema);

//
// MERGE
//
// The main entity (keepId) gets every credit of the secondary one (removeId), which is then deleted
export const EntityMergeBodySchema = z
	.object({ keepId: z.uuid(), removeId: z.uuid() })
	.refine(({ keepId, removeId }) => keepId !== removeId, { message: "two different entities", path: ["removeId"] });
export type EntityMergeBody = z.infer<typeof EntityMergeBodySchema>;
