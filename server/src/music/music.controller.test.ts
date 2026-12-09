import type { NestNodeApplication } from "@nestjs/platform-node";

import { afterEach, describe, expect, it, vi } from "vitest";

import { coreNode, musicAlbum, musicAlbumArtist, musicGenre, musicListening } from "../database/schema.js";
import { makeFakeDrizzle } from "../test-support/fake-drizzle.js";
import { buildTestApp } from "../test-support/test-app.js";
import { GenresRepository } from "./genres.repository.js";
import { MusicModule } from "./music.module.js";

const UUID = "11111111-1111-4111-8111-111111111111";
const ALBUM_ID = "22222222-2222-4222-8222-222222222222";
const ENTITY_ID = "33333333-3333-4333-8333-333333333333";
const OWNER = { user: { id: "owner" }, session: { id: "session" } };

// an album in the API shape
const ALBUM = {
	id: ALBUM_ID,
	title: "Moving Pictures",
	releaseDate: "1981",
	duration: 40,
	genreId: UUID,
	genre: "prog rock",
	compilation: false,
	artists: [
		{
			entityId: ENTITY_ID,
			name: "Rush",
			kind: "group",
			creditedAs: null,
			picture: `/images/entity/${ENTITY_ID}?v=1a2b`,
		},
	],
};
// as the relational query reads it
const ALBUM_ROW = {
	id: ALBUM_ID,
	title: "Moving Pictures",
	releaseDate: "1981",
	duration: 40,
	genreId: UUID,
	compilation: false,
	genre: { id: UUID, name: "prog rock", parentId: null, parent: null },
	artists: [
		{
			albumId: ALBUM_ID,
			entityId: ENTITY_ID,
			creditedAs: null,
			order: 0,
			entity: { name: "Rush", kind: "group", pictureKey: "entity/rush.1a2b.avif" },
		},
	],
};
const LISTENING = { id: UUID, date: "2024-06-01", duration: null, contextTags: [], album: ALBUM };
const LISTENING_ROW = {
	id: UUID,
	albumId: ALBUM_ID,
	date: "2024-06-01",
	duration: null,
	contextTags: [],
	createdAt: "2024-06-01T10:00:00",
	album: ALBUM_ROW,
};
const LISTENING_BODY = { date: "2024-06-01", duration: null, contextTags: [] };
const ALBUM_BODY = {
	title: "Moving Pictures",
	releaseDate: "1981",
	duration: 40,
	genreId: UUID,
	compilation: false,
	artists: [{ entityId: ENTITY_ID, creditedAs: null }],
};

const tablesOf = (fn: { mock: { calls: unknown[][] } }) => fn.mock.calls.map((call) => call[0]);

async function setup(session: unknown = OWNER, builderResult?: unknown) {
	const { db } = makeFakeDrizzle({ builderResult });
	const app = await buildTestApp(MusicModule, { drizzle: db, session });
	return { app, db };
}

describe("MusicModule controllers", () => {
	let app: NestNodeApplication;

	afterEach(async () => {
		vi.restoreAllMocks();
		await app.close();
	});

	describe("auth", () => {
		it("lets an anonymous visitor read the listenings, the albums and the stats", async () => {
			({ app } = await setup(null));

			for (const url of [
				"/music/listenings",
				"/music/albums?search=rush",
				"/music/stats?from=2024-01-01&to=2024-01-31",
				"/music/stats/fortnight",
			]) {
				expect((await app.inject({ method: "GET", url })).statusCode, url).toBe(200);
			}
		});

		it("keeps the genres, the reports and the writes for the owner", async () => {
			({ app } = await setup(null));

			expect((await app.inject({ method: "GET", url: "/music/genres" })).statusCode).toBe(401);
			expect(
				(await app.inject({ method: "GET", url: "/music/reports?from=2024-01-01&to=2024-01-31" })).statusCode,
			).toBe(401);
			expect((await app.inject({ method: "DELETE", url: `/music/listenings/${UUID}` })).statusCode).toBe(401);
			expect(
				(await app.inject({ method: "PUT", url: `/music/albums/${ALBUM_ID}`, payload: ALBUM_BODY })).statusCode,
			).toBe(401);
		});
	});

	describe("validation", () => {
		it("rejects a non-uuid listening id", async () => {
			({ app } = await setup());
			expect((await app.inject({ method: "GET", url: "/music/listenings/nope" })).statusCode).toBe(400);
		});
		it("rejects an incomplete genre save", async () => {
			({ app } = await setup());
			expect((await app.inject({ method: "POST", url: "/music/genres", payload: {} })).statusCode).toBe(400);
		});
		it("rejects a new listening without album, or with both an album id and a new album", async () => {
			({ app } = await setup());
			for (const payload of [LISTENING_BODY, { ...LISTENING_BODY, albumId: ALBUM_ID, album: ALBUM_BODY }]) {
				expect((await app.inject({ method: "POST", url: "/music/listenings", payload })).statusCode).toBe(400);
			}
		});
		it("rejects an album without artist, with an artist twice or with a malformed release date", async () => {
			({ app } = await setup());
			for (const album of [
				{ ...ALBUM_BODY, artists: [] },
				{ ...ALBUM_BODY, artists: [...ALBUM_BODY.artists, ...ALBUM_BODY.artists] },
				{ ...ALBUM_BODY, releaseDate: "81" },
			]) {
				expect(
					(await app.inject({ method: "PUT", url: `/music/albums/${ALBUM_ID}`, payload: album })).statusCode,
				).toBe(400);
			}
		});
		it("rejects a non-uuid delete id", async () => {
			({ app } = await setup());
			expect((await app.inject({ method: "DELETE", url: "/music/listenings/nope" })).statusCode).toBe(400);
		});
		it("requires the stats period", async () => {
			({ app } = await setup());
			expect((await app.inject({ method: "GET", url: "/music/stats" })).statusCode).toBe(400);
		});
	});

	describe("listenings", () => {
		it("GET /listenings answers each listening with its album", async () => {
			const ctx = await setup();
			app = ctx.app;
			(ctx.db.query as any).musicListening.findMany.mockResolvedValue([LISTENING_ROW]);

			const res = await app.inject({ method: "GET", url: "/music/listenings?from=2024-06-01&to=2024-06-30" });

			expect(res.statusCode).toBe(200);
			expect(res.json()).toEqual([LISTENING]);
			expect((ctx.db.query as any).musicListening.findMany).toHaveBeenCalledWith(
				expect.objectContaining({ where: { date: { gte: "2024-06-01", lte: "2024-06-30" } } }),
			);
		});

		it("GET /listenings/:id loads one listening, 404 for an unknown one", async () => {
			const ctx = await setup();
			app = ctx.app;
			(ctx.db.query as any).musicListening.findFirst.mockResolvedValueOnce(LISTENING_ROW);

			const res = await app.inject({ method: "GET", url: `/music/listenings/${UUID}` });
			expect(res.statusCode).toBe(200);
			expect(res.json()).toEqual(LISTENING);

			const unknown = await app.inject({ method: "GET", url: `/music/listenings/${UUID}` });
			expect(unknown.statusCode).toBe(404);
			expect(unknown.json()).toMatchObject({ code: "not_found", params: { resource: "listening" } });
		});

		it("POST / with an album id inserts only the listening and answers 201 with it", async () => {
			const ctx = await setup(OWNER, [{ id: UUID, duration: 40 }]);
			app = ctx.app;
			(ctx.db.query as any).musicListening.findFirst.mockResolvedValue(LISTENING_ROW);

			const res = await app.inject({
				method: "POST",
				url: "/music/listenings",
				payload: { ...LISTENING_BODY, albumId: ALBUM_ID },
			});

			expect(res.statusCode).toBe(201);
			expect(res.json()).toEqual(LISTENING);
			expect(tablesOf(ctx.db.insert)).toEqual([musicListening]);
		});

		it("POST / with an unknown album id answers 400", async () => {
			({ app } = await setup(OWNER, []));

			const res = await app.inject({
				method: "POST",
				url: "/music/listenings",
				payload: { ...LISTENING_BODY, albumId: ALBUM_ID },
			});

			expect(res.statusCode).toBe(400);
			expect(res.json()).toMatchObject({ code: "invalid_reference", params: { resource: "album" } });
		});

		it("POST / with a new album creates it (node, album, artists) with the partial listening", async () => {
			// every select answers a row: the genre exists, the artist entity too (count 1)
			const ctx = await setup(OWNER, [{ id: UUID, duration: 40, count: 1 }]);
			app = ctx.app;
			(ctx.db.query as any).musicListening.findFirst.mockResolvedValue({ ...LISTENING_ROW, duration: 18 });

			const res = await app.inject({
				method: "POST",
				url: "/music/listenings",
				payload: { ...LISTENING_BODY, duration: 18, album: ALBUM_BODY },
			});

			expect(res.statusCode).toBe(201);
			expect(res.json()).toEqual({ ...LISTENING, duration: 18 });
			expect(tablesOf(ctx.db.insert)).toEqual([coreNode, musicAlbum, musicAlbumArtist, musicListening]);
		});

		it("POST / with a new album crediting an unknown entity answers 400", async () => {
			const ctx = await setup(OWNER, [{ count: 0 }]);
			app = ctx.app;

			const res = await app.inject({
				method: "POST",
				url: "/music/listenings",
				payload: { ...LISTENING_BODY, album: ALBUM_BODY },
			});

			expect(res.statusCode).toBe(400);
			expect(res.json()).toMatchObject({ code: "invalid_reference", params: { resource: "entity" } });
			expect(ctx.db.insert).not.toHaveBeenCalled();
		});

		it("PUT /:id updates the listening's fields only, 404 for an unknown id", async () => {
			const ctx = await setup(OWNER, [{ albumId: ALBUM_ID, duration: 40 }]);
			app = ctx.app;
			(ctx.db.query as any).musicListening.findFirst.mockResolvedValue(LISTENING_ROW);

			const res = await app.inject({ method: "PUT", url: `/music/listenings/${UUID}`, payload: LISTENING_BODY });
			expect(res.statusCode).toBe(200);
			expect(res.json()).toEqual(LISTENING);
			expect(tablesOf(ctx.db.update)).toEqual([musicListening]);

			await app.close();
			({ app } = await setup(OWNER, []));
			const unknown = await app.inject({
				method: "PUT",
				url: `/music/listenings/${UUID}`,
				payload: LISTENING_BODY,
			});
			expect(unknown.statusCode).toBe(404);
		});

		it("DELETE /:id removes a listening and its album when it was the last one, 404 for an unknown id", async () => {
			// the delete answers the listening's album; the album has no listening left (the select answers none)
			const ctx = await setup(OWNER, []);
			app = ctx.app;
			ctx.db.delete.mockImplementationOnce(() => ({
				where: () => ({ returning: () => Promise.resolve([{ albumId: ALBUM_ID }]) }),
			}));

			const res = await app.inject({ method: "DELETE", url: `/music/listenings/${UUID}` });
			expect(res.statusCode).toBe(204);
			expect(tablesOf(ctx.db.delete)).toEqual([musicListening, coreNode]);

			expect((await app.inject({ method: "DELETE", url: `/music/listenings/${UUID}` })).statusCode).toBe(404);
		});
	});

	describe("albums", () => {
		it("GET /albums answers the matching albums, most recently listened first", async () => {
			const ctx = await setup(OWNER, [{ id: ALBUM_ID }]);
			app = ctx.app;
			(ctx.db.query as any).musicAlbum.findMany.mockResolvedValue([ALBUM_ROW]);

			const res = await app.inject({ method: "GET", url: "/music/albums?search=rush" });

			expect(res.statusCode).toBe(200);
			expect(res.json()).toEqual([ALBUM]);
		});

		it("GET /entities/:entityId answers the entity's albums with their listenings count and last listening", async () => {
			const ctx = await setup(null, [{ id: ALBUM_ID, listeningsCount: 2, lastListening: "2024-06-01" }]);
			app = ctx.app;
			(ctx.db.query as any).musicAlbum.findMany.mockResolvedValue([ALBUM_ROW]);

			const res = await app.inject({ method: "GET", url: `/music/entities/${ENTITY_ID}` });

			expect(res.statusCode).toBe(200);
			expect(res.json()).toEqual([{ ...ALBUM, listeningsCount: 2, lastListening: "2024-06-01" }]);
		});

		it("GET /albums/:id answers the album with its listenings, 404 for an unknown one", async () => {
			const ctx = await setup();
			app = ctx.app;
			const { album: _album, albumId: _albumId, ...listening } = LISTENING_ROW;
			(ctx.db.query as any).musicAlbum.findFirst.mockResolvedValueOnce({ ...ALBUM_ROW, listenings: [listening] });

			const res = await app.inject({ method: "GET", url: `/music/albums/${ALBUM_ID}` });
			expect(res.statusCode).toBe(200);
			const { album: _, ...listeningOut } = LISTENING;
			expect(res.json()).toEqual({ ...ALBUM, listenings: [listeningOut] });

			const unknown = await app.inject({ method: "GET", url: `/music/albums/${ALBUM_ID}` });
			expect(unknown.statusCode).toBe(404);
			expect(unknown.json()).toMatchObject({ code: "not_found", params: { resource: "album" } });
		});

		it("PUT /albums/:id saves the album's fields and replaces its artists, 404 for an unknown one", async () => {
			const ctx = await setup(OWNER, [{ id: ALBUM_ID, count: 1 }]);
			app = ctx.app;
			(ctx.db.query as any).musicAlbum.findFirst.mockResolvedValue({ ...ALBUM_ROW, listenings: [] });

			const res = await app.inject({ method: "PUT", url: `/music/albums/${ALBUM_ID}`, payload: ALBUM_BODY });
			expect(res.statusCode).toBe(200);
			expect(res.json()).toEqual({ ...ALBUM, listenings: [] });
			expect(tablesOf(ctx.db.update)).toEqual([musicAlbum, coreNode]);
			expect(tablesOf(ctx.db.delete)).toEqual([musicAlbumArtist]);
			expect(tablesOf(ctx.db.insert)).toEqual([musicAlbumArtist]);

			// the album update answers no row
			ctx.db.update.mockImplementationOnce(() => ({
				set: () => ({ where: () => ({ returning: () => Promise.resolve([]) }) }),
			}));
			const unknown = await app.inject({ method: "PUT", url: `/music/albums/${ALBUM_ID}`, payload: ALBUM_BODY });
			expect(unknown.statusCode).toBe(404);
		});
	});

	describe("genres", () => {
		const GENRE = { id: UUID, name: "Grunge", parentId: ALBUM_ID, albumsCount: 2 };

		it("GET /genres lists the genres, each with its parent and its albums count", async () => {
			({ app } = await setup(OWNER, [GENRE]));

			const res = await app.inject({ method: "GET", url: "/music/genres" });
			expect(res.statusCode).toBe(200);
			expect(res.json()).toEqual([GENRE]);
		});

		it("POST /genres creates a genre under its parent and answers 201 with it", async () => {
			const ctx = await setup(OWNER, [{ ...GENRE, parentId: null }]);
			app = ctx.app;
			vi.spyOn(GenresRepository.prototype, "findByName").mockResolvedValue(undefined);

			const res = await app.inject({
				method: "POST",
				url: "/music/genres",
				payload: { name: "Grunge", parentId: ALBUM_ID },
			});

			expect(res.statusCode).toBe(201);
			expect(tablesOf(ctx.db.insert)).toEqual([musicGenre]);
		});

		it("POST /genres answers 409 for a name already taken", async () => {
			({ app } = await setup(OWNER, [GENRE]));

			const res = await app.inject({
				method: "POST",
				url: "/music/genres",
				payload: { name: "grunge", parentId: null },
			});

			expect(res.statusCode).toBe(409);
			expect(res.json()).toMatchObject({ code: "genre.name_taken" });
		});

		it("DELETE /genres/:id answers 409 while albums use it", async () => {
			const ctx = await setup(OWNER, [GENRE]);
			app = ctx.app;

			const res = await app.inject({ method: "DELETE", url: `/music/genres/${UUID}` });
			expect(res.statusCode).toBe(409);
			expect(res.json()).toMatchObject({ code: "has_dependents", params: { dependent: "albums", count: 2 } });
			expect(ctx.db.delete).not.toHaveBeenCalled();
		});

		it("DELETE /genres/:id detaches its children and deletes it, 404 for an unknown id", async () => {
			const ctx = await setup(OWNER, [{ ...GENRE, albumsCount: 0 }]);
			app = ctx.app;

			const res = await app.inject({ method: "DELETE", url: `/music/genres/${UUID}` });
			expect(res.statusCode).toBe(204);
			expect(tablesOf(ctx.db.update)).toEqual([musicGenre]);
			expect(tablesOf(ctx.db.delete)).toEqual([musicGenre]);

			await app.close();
			({ app } = await setup(OWNER, []));
			expect((await app.inject({ method: "DELETE", url: `/music/genres/${UUID}` })).statusCode).toBe(404);
		});
	});
});
