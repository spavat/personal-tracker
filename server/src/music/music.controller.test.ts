import type { NestNodeApplication } from "@nestjs/platform-node";

import { afterEach, describe, expect, it } from "vitest";

import { coreNode, musicGenre, musicListening } from "../database/schema.js";
import { makeFakeDrizzle } from "../test-support/fake-drizzle.js";
import { buildTestApp } from "../test-support/test-app.js";
import { MusicModule } from "./music.module.js";

const UUID = "11111111-1111-4111-8111-111111111111";
const OWNER = { user: { id: "owner" }, session: { id: "session" } };

// a listening in the API shape
const LISTENING = {
	id: UUID,
	listeningDate: "2024-06-01",
	artist: ["Rush"],
	album: "Moving Pictures",
	releaseDate: "1981",
	duration: 40,
	genre: "prog rock",
	contextTags: [],
	compilation: false,
};
// as the repository reads it: with its creation time
const LISTENING_ROW = { ...LISTENING, createdAt: "2024-06-01T10:00:00" };
const { id: _id, ...BODY } = LISTENING;

const tablesOf = (fn: { mock: { calls: unknown[][] } }) => fn.mock.calls.map((call) => call[0]);

async function setup(session: unknown = OWNER, builderResult?: unknown) {
	const { db } = makeFakeDrizzle({ builderResult });
	const app = await buildTestApp(MusicModule, { drizzle: db, session });
	return { app, db };
}

describe("MusicModule controllers", () => {
	let app: NestNodeApplication;

	afterEach(async () => {
		await app.close();
	});

	describe("auth", () => {
		it("lets an anonymous visitor read the listenings and the stats", async () => {
			({ app } = await setup(null));

			for (const url of [
				"/music/listenings",
				"/music/search?search=rush",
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
		it("rejects an incomplete listening save", async () => {
			({ app } = await setup());
			expect((await app.inject({ method: "POST", url: "/music/listenings", payload: {} })).statusCode).toBe(400);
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
		it("GET /listenings strips the fields outside the response schema", async () => {
			({ app } = await setup(OWNER, [LISTENING_ROW]));

			const res = await app.inject({ method: "GET", url: "/music/listenings" });

			expect(res.statusCode).toBe(200);
			expect(res.json()).toEqual([LISTENING]);
		});

		it("GET /search reads the latest listening of each album", async () => {
			const ctx = await setup(OWNER, [LISTENING_ROW]);
			app = ctx.app;

			const res = await app.inject({ method: "GET", url: "/music/search?search=rush" });
			expect(res.statusCode).toBe(200);
			expect(res.json()).toEqual([LISTENING]);
			expect(ctx.db.selectDistinctOn).toHaveBeenCalledTimes(1);
		});

		it("GET /listenings/:id loads one listening", async () => {
			({ app } = await setup(OWNER, [LISTENING_ROW]));

			const res = await app.inject({ method: "GET", url: `/music/listenings/${UUID}` });

			expect(res.statusCode).toBe(200);
			expect(res.json()).toEqual(LISTENING);
		});

		it("GET /listenings/:id 404s for an unknown listening", async () => {
			({ app } = await setup());

			const res = await app.inject({ method: "GET", url: `/music/listenings/${UUID}` });

			expect(res.statusCode).toBe(404);
			expect(res.json()).toMatchObject({ statusCode: 404, code: "not_found", params: { resource: "listening" } });
		});

		it("POST / inserts a listening of its album and answers 201 with it", async () => {
			const ctx = await setup(OWNER, [LISTENING_ROW]);
			app = ctx.app;

			const res = await app.inject({ method: "POST", url: "/music/listenings", payload: BODY });

			expect(res.statusCode).toBe(201);
			expect(res.json()).toEqual(LISTENING);
			// the album, its genre and its artist exist (every select answers a row): only the listening is inserted
			expect(tablesOf(ctx.db.insert)).toEqual([musicListening]);
		});

		it("PUT /:id answers 200 with the updated listening, 404 for an unknown id", async () => {
			const ctx = await setup(OWNER, [LISTENING_ROW]);
			app = ctx.app;

			const res = await app.inject({ method: "PUT", url: `/music/listenings/${UUID}`, payload: BODY });
			expect(res.statusCode).toBe(200);
			expect(res.json()).toEqual(LISTENING);
			expect(tablesOf(ctx.db.update)).toContain(musicListening);

			await app.close();
			({ app } = await setup(OWNER, []));
			const unknown = await app.inject({ method: "PUT", url: `/music/listenings/${UUID}`, payload: BODY });
			expect(unknown.statusCode).toBe(404);
		});

		it("DELETE /:id removes a listening, 404 for an unknown id", async () => {
			const ctx = await setup(OWNER, [{ albumId: UUID, id: UUID }]);
			app = ctx.app;

			const res = await app.inject({ method: "DELETE", url: `/music/listenings/${UUID}` });
			expect(res.statusCode).toBe(204);
			expect(tablesOf(ctx.db.delete)).toEqual([musicListening]);

			await app.close();
			({ app } = await setup(OWNER, []));
			expect((await app.inject({ method: "DELETE", url: `/music/listenings/${UUID}` })).statusCode).toBe(404);
		});
	});

	describe("genres", () => {
		const GROUP_ROW = { id: UUID, name: "Rock", children: ["Grunge", "Hard Rock"], used: true };

		it("GET /genres lists the genre groups, a used main genre among its genres", async () => {
			({ app } = await setup(OWNER, [GROUP_ROW]));

			const res = await app.inject({ method: "GET", url: "/music/genres" });
			expect(res.statusCode).toBe(200);
			expect(res.json()).toEqual([{ id: UUID, name: "Rock", genres: ["Rock", "Grunge", "Hard Rock"] }]);
		});

		it("POST /genres saves a genre group", async () => {
			const ctx = await setup(OWNER, [GROUP_ROW]);
			app = ctx.app;

			const res = await app.inject({
				method: "POST",
				url: "/music/genres",
				payload: { name: "Rock", genres: ["Grunge", "Hard Rock"] },
			});

			expect(res.statusCode).toBe(201);
			expect(res.json()).toMatchObject({ id: UUID, name: "Rock" });
			expect(tablesOf(ctx.db.update)).toContain(musicGenre);
		});

		it("DELETE /genres/:id ungroups its genres, 404 for an unknown id", async () => {
			const ctx = await setup(OWNER, [{ id: UUID }]);
			app = ctx.app;

			const res = await app.inject({ method: "DELETE", url: `/music/genres/${UUID}` });
			expect(res.statusCode).toBe(204);
			expect(tablesOf(ctx.db.update)).toEqual([musicGenre]);
			expect(ctx.db.delete).not.toHaveBeenCalledWith(coreNode);

			await app.close();
			({ app } = await setup(OWNER, []));
			expect((await app.inject({ method: "DELETE", url: `/music/genres/${UUID}` })).statusCode).toBe(404);
		});
	});
});
