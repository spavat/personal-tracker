import type { NestNodeApplication } from "@nestjs/platform-node";

import { afterEach, describe, expect, it, vi } from "vitest";

import { makeFakeDrizzle } from "../test-support/fake-drizzle.js";
import { buildTestApp } from "../test-support/test-app.js";
import { GameModule } from "./game.module.js";
import { GameRepository } from "./game.repository.js";

const GAME = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const OWNER = { user: { id: "owner" }, session: { id: "session" } };

// builderResult: what every query resolves to (the game a play is added to, the play a delete removes…)
async function setup(session: unknown = OWNER, builderResult?: unknown) {
	const { db } = makeFakeDrizzle({ builderResult });
	const app = await buildTestApp(GameModule, { drizzle: db, session });
	return { app, db };
}
// a query resolving to no row
const noRow = () => makeFakeDrizzle().db.select();

describe("GameModule controllers", () => {
	let app: NestNodeApplication;

	afterEach(async () => {
		await app.close();
	});

	it("opens the game lists and details to visitors, not the writes nor the sync", async () => {
		({ app } = await setup(null));

		expect((await app.inject({ method: "GET", url: "/game/games" })).statusCode).toBe(200);
		expect((await app.inject({ method: "GET", url: "/game/plays" })).statusCode).toBe(200);
		expect((await app.inject({ method: "GET", url: `/game/entities/${OTHER}` })).statusCode).toBe(200);
		expect(
			(await app.inject({ method: "GET", url: "/game/report?from=2026-01-01&to=2026-12-31" })).statusCode,
		).toBe(200);
		expect((await app.inject({ method: "POST", url: "/game/games", payload: {} })).statusCode).toBe(401);
		expect((await app.inject({ method: "GET", url: "/game/sync/status" })).statusCode).toBe(401);
	});

	it("GET /report needs its period", async () => {
		({ app } = await setup());
		expect((await app.inject({ method: "GET", url: "/game/report?from=2026-01-01" })).statusCode).toBe(400);
	});

	it("GET /entities/:entityId rejects an id that is not a uuid", async () => {
		({ app } = await setup());
		expect((await app.inject({ method: "GET", url: "/game/entities/ubisoft" })).statusCode).toBe(400);
	});

	it("GET /games/:id answers 404 for an unknown game", async () => {
		({ app } = await setup());
		expect((await app.inject({ method: "GET", url: `/game/games/${GAME}` })).statusCode).toBe(404);
	});

	it("rejects a game body without its game", async () => {
		const ctx = await setup();
		app = ctx.app;

		const res = await app.inject({ method: "POST", url: "/game/games", payload: { play: { date: "2026-11-01" } } });

		expect(res.statusCode).toBe(400);
		expect(ctx.db.insert).not.toHaveBeenCalled();
	});

	it("rejects an unknown credit role or status with 400", async () => {
		const ctx = await setup();
		app = ctx.app;
		const game = { name: "Celeste", status: null, contributors: [] };
		const credit = { entityId: OTHER, role: "developer", creditedAs: null };

		for (const payload of [
			{ game: { ...game, status: "done" } },
			{ game: { ...game, contributors: [{ ...credit, role: "composer" }] } },
			{ game: { name: "Celeste", developper: "EXOK" } },
		]) {
			expect((await app.inject({ method: "POST", url: "/game/games", payload })).statusCode).toBe(400);
		}
		expect(ctx.db.insert).not.toHaveBeenCalled();
	});

	describe("taxonomy", () => {
		const record = {
			id: GAME,
			name: "Hades",
			status: null,
			contributors: [],
			genre: null,
			subgenres: [],
			plays: [],
		};

		it("POST /games saves the genre and subgenres trimmed, without empty values nor repeats", async () => {
			({ app } = await setup());
			const insert = vi.spyOn(app.get(GameRepository), "insert").mockResolvedValue(record);

			const res = await app.inject({
				method: "POST",
				url: "/game/games",
				payload: {
					game: {
						name: "Hades",
						status: null,
						genre: " Rogue-lite ",
						subgenres: ["Action ", "", "Hack and slash", "Action"],
					},
				},
			});

			expect(res.statusCode).toBe(201);
			expect(insert).toHaveBeenCalledWith(
				expect.any(String),
				expect.objectContaining({ genre: "Rogue-lite", subgenres: ["Action", "Hack and slash"] }),
				[],
			);
		});

		it("PUT /games/:id saves an empty genre as none", async () => {
			({ app } = await setup());
			const repo = app.get(GameRepository);
			vi.spyOn(repo, "findById").mockResolvedValue(record);
			const update = vi.spyOn(repo, "update").mockResolvedValue(record);

			const res = await app.inject({
				method: "PUT",
				url: `/game/games/${GAME}`,
				payload: { game: { name: "Hades", status: null, genre: "  " } },
			});

			expect(res.statusCode).toBe(200);
			expect(update).toHaveBeenCalledWith(GAME, expect.objectContaining({ genre: null, subgenres: [] }));
		});

		it("refuses subgenres without a genre", async () => {
			const ctx = await setup();
			app = ctx.app;

			const res = await app.inject({
				method: "POST",
				url: "/game/games",
				payload: { game: { name: "Hades", status: null, genre: "", subgenres: ["Action"] } },
			});

			expect(res.statusCode).toBe(400);
			expect(ctx.db.insert).not.toHaveBeenCalled();
		});

		it("GET /taxonomy answers the genres with their subgenres, to the owner only", async () => {
			({ app } = await setup(OWNER, [
				{ genre: "Rogue-lite", subgenres: ["Deckbuilder"] },
				{ genre: null, subgenres: [] },
			]));

			const res = await app.inject({ method: "GET", url: "/game/taxonomy" });

			expect(res.statusCode).toBe(200);
			expect(res.json()).toEqual({ genres: [{ genre: "Rogue-lite", subgenres: ["Deckbuilder"] }] });
			await app.close();

			({ app } = await setup(null));
			expect((await app.inject({ method: "GET", url: "/game/taxonomy" })).statusCode).toBe(401);
		});
	});

	it("POST /games/:gameId/plays answers 201 with the play, 404 for an unknown game", async () => {
		const ctx = await setup(OWNER, [{ id: GAME }]);
		app = ctx.app;
		const url = `/game/games/${GAME}/plays`;

		const res = await app.inject({ method: "POST", url, payload: { date: "2026-11-01", duration: 30 } });
		expect(res.statusCode).toBe(201);
		expect(res.json()).toMatchObject({ id: expect.any(String), date: "2026-11-01", duration: 30 });

		ctx.db.select.mockImplementationOnce(noRow);
		expect((await app.inject({ method: "POST", url, payload: { date: "2026-11-01" } })).statusCode).toBe(404);
	});

	it("DELETE /games/:gameId/plays/:playId answers 204, 404 for an unknown play", async () => {
		const ctx = await setup(OWNER, [{ id: OTHER }]);
		app = ctx.app;
		const url = `/game/games/${GAME}/plays/${OTHER}`;

		expect((await app.inject({ method: "DELETE", url })).statusCode).toBe(204);
		expect(ctx.db.delete).toHaveBeenCalled();

		ctx.db.delete.mockImplementationOnce(noRow);
		expect((await app.inject({ method: "DELETE", url })).statusCode).toBe(404);
	});

	describe("sync", () => {
		it("GET /sync/status reports each store, none configured here", async () => {
			({ app } = await setup());

			const res = await app.inject({ method: "GET", url: "/game/sync/status" });

			expect(res.statusCode).toBe(200);
			expect(
				res.json().stores.map((s: { store: string; configured: boolean }) => [s.store, s.configured]),
			).toEqual([
				["steam", false],
				["gog", false],
				["epic", false],
			]);
		});

		it("rejects an unknown store with 400", async () => {
			({ app } = await setup());
			expect((await app.inject({ method: "POST", url: "/game/sync/import/itch/preview" })).statusCode).toBe(400);
		});

		it("answers 502 to an import of a store that isn't configured", async () => {
			({ app } = await setup());
			const res = await app.inject({ method: "POST", url: "/game/sync/import/steam/preview" });
			expect(res.statusCode).toBe(502);
			expect(res.json()).toMatchObject({ code: "upstream_unavailable", params: { service: "steam" } });
		});

		it("POST /sync/run skips the stores that aren't configured", async () => {
			({ app } = await setup());
			const res = await app.inject({ method: "POST", url: "/game/sync/run" });
			expect(res.statusCode).toBe(200);
			expect(res.json()).toEqual([]);
		});

		it("answers 400 to a replay of a day no snapshot covers", async () => {
			({ app } = await setup());
			expect((await app.inject({ method: "POST", url: "/game/sync/replay/steam/2020-01-01" })).statusCode).toBe(
				400,
			);
		});

		it("merge answers 400 for a game merged with itself, 404 for an unknown one", async () => {
			({ app } = await setup());

			const self = await app.inject({
				method: "POST",
				url: "/game/sync/merge",
				payload: { keepId: GAME, removeId: GAME },
			});
			const unknown = await app.inject({
				method: "POST",
				url: "/game/sync/merge",
				payload: { keepId: GAME, removeId: OTHER },
			});

			expect(self.statusCode).toBe(400);
			expect(unknown.statusCode).toBe(404);
		});
	});
});
