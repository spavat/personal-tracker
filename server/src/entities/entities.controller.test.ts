import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { coreEntity, coreEntityPerson, coreEntityWork, coreNode } from "../database/schema.js";
import { makeFakeDrizzle } from "../test-support/fake-drizzle.js";
import { buildTestApp } from "../test-support/test-app.js";
import { EntitiesModule } from "./entities.module.js";

const OWNER = { user: { id: "owner" }, session: { id: "session" } };

const ID = "0b9c1a2e-5d3f-4c8a-9e7b-1f2a3b4c5d6e";
const CARROLL = {
	id: ID,
	kind: "person",
	name: "Lewis Carroll",
	sortName: "Carroll, Lewis",
	realName: "Charles Lutwidge Dodgson",
	noPicture: false,
	urls: ["https://fr.wikipedia.org/wiki/Lewis_Carroll"],
	medium: null,
};
// as stored: the portrait is a key, given as a URL
const CARROLL_ROW = { ...CARROLL, pictureKey: null };
const CARROLL_VIEW = { ...CARROLL, picture: null };
// a work credited as an artist (a cast recording)
const WICKED = { ...CARROLL, kind: "work", name: "Wicked", sortName: null, realName: null, urls: [], medium: "show" };
const WICKED_ROW = { ...WICKED, pictureKey: null };

async function buildApp(builderResult?: unknown) {
	const { db } = makeFakeDrizzle({ builderResult });
	const app = await buildTestApp(EntitiesModule, { drizzle: db, session: OWNER });
	return { app, db };
}

describe("entities routes", () => {
	let ctx: Awaited<ReturnType<typeof buildApp>>;

	beforeEach(async () => {
		ctx = await buildApp();
	});
	afterEach(async () => {
		await ctx.app.close();
	});

	it("GET / runs the list query", async () => {
		const res = await ctx.app.inject({ method: "GET", url: "/entities?kind=person&search=carroll" });
		expect(res.statusCode).toBe(200);
		expect(ctx.db.select).toHaveBeenCalled();
	});

	it("GET /completion runs the completion query", async () => {
		const res = await ctx.app.inject({ method: "GET", url: "/entities/completion?list=unknown" });
		expect(res.statusCode).toBe(200);
		expect(ctx.db.select).toHaveBeenCalled();
	});

	it("GET /completion rejects an unknown list", async () => {
		expect((await ctx.app.inject({ method: "GET", url: "/entities/completion?list=all" })).statusCode).toBe(400);
	});

	it("GET /picture-suggestions/:source searches the source for the name", async () => {
		const fetch = vi.fn().mockResolvedValue(
			new Response(
				JSON.stringify({
					data: [
						{
							id: 1,
							name: "Danakil",
							link: "https://www.deezer.com/artist/1",
							picture_xl: "https://cdn-images.dzcdn.net/images/artist/abc/1000x1000-000000-80-0-0.jpg",
							nb_fan: 1200,
						},
					],
				}),
			),
		);
		vi.stubGlobal("fetch", fetch);
		try {
			const res = await ctx.app.inject({
				method: "GET",
				url: "/entities/picture-suggestions/deezer?name=Danakil",
			});
			expect(res.statusCode).toBe(200);
			expect(res.json()).toEqual([
				{
					id: "1",
					name: "Danakil",
					detail: expect.stringContaining("fans"),
					picture: "https://cdn-images.dzcdn.net/images/artist/abc/1000x1000-000000-80-0-0.jpg",
					thumbnail: "https://cdn-images.dzcdn.net/images/artist/abc/250x250-000000-80-0-0.jpg",
					link: "https://www.deezer.com/artist/1",
				},
			]);
			expect(String(fetch.mock.calls[0]?.[0])).toContain("q=Danakil");
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it("GET /picture-suggestions/:source rejects an unknown source and an empty name", async () => {
		for (const url of [
			"/entities/picture-suggestions/spotify?name=Danakil",
			"/entities/picture-suggestions/deezer?name=%20",
		]) {
			expect((await ctx.app.inject({ method: "GET", url })).statusCode).toBe(400);
		}
	});

	it("GET / rejects an unknown kind", async () => {
		expect((await ctx.app.inject({ method: "GET", url: "/entities?kind=robot" })).statusCode).toBe(400);
	});

	it("POST / rejects an empty name", async () => {
		const res = await ctx.app.inject({
			method: "POST",
			url: "/entities",
			payload: { kind: "person", name: " " },
		});
		expect(res.statusCode).toBe(400);
	});

	it("POST / rejects a URL that isn't one", async () => {
		const res = await ctx.app.inject({
			method: "POST",
			url: "/entities",
			payload: { kind: "person", name: "Lewis Carroll", urls: ["wikipedia"] },
		});
		expect(res.statusCode).toBe(400);
	});

	it("POST / creates the node, the entity and its subtype row", async () => {
		await ctx.app.close();
		ctx = await buildApp([CARROLL_ROW]);
		const { id: _id, ...body } = CARROLL;
		const res = await ctx.app.inject({ method: "POST", url: "/entities", payload: body });
		expect(res.statusCode).toBe(201);
		expect(res.json()).toEqual(CARROLL_VIEW);
		expect(ctx.db.insert.mock.calls.map((call: unknown[]) => call[0])).toEqual([
			coreNode,
			coreEntity,
			coreEntityPerson,
		]);
	});

	it("PUT /:id renames an existing entity and its node", async () => {
		await ctx.app.close();
		ctx = await buildApp([CARROLL_ROW]);
		const res = await ctx.app.inject({ method: "PUT", url: `/entities/${ID}`, payload: CARROLL });
		expect(res.statusCode).toBe(200);
		expect(res.json()).toEqual(CARROLL_VIEW);
		expect(ctx.db.update.mock.calls.map((call: unknown[]) => call[0])).toEqual([coreEntity, coreNode]);
		expect(ctx.db.insert).not.toHaveBeenCalled();
	});

	it("POST / creates a work with its medium", async () => {
		await ctx.app.close();
		ctx = await buildApp([WICKED_ROW]);
		const { id: _id, ...body } = WICKED;
		const res = await ctx.app.inject({ method: "POST", url: "/entities", payload: body });
		expect(res.statusCode).toBe(201);
		expect(res.json()).toEqual({ ...WICKED, picture: null });
		expect(ctx.db.insert).toHaveBeenLastCalledWith(coreEntityWork);
	});

	it("POST / rejects an unknown medium", async () => {
		const res = await ctx.app.inject({
			method: "POST",
			url: "/entities",
			payload: { kind: "work", name: "Wicked", medium: "opera" },
		});
		expect(res.statusCode).toBe(400);
	});

	it("POST / ignores a medium on another kind than work", async () => {
		await ctx.app.close();
		ctx = await buildApp([CARROLL_ROW]);
		const { id: _id, ...body } = CARROLL;
		const res = await ctx.app.inject({ method: "POST", url: "/entities", payload: { ...body, medium: "show" } });
		expect(res.statusCode).toBe(201);
		expect(res.json()).toMatchObject({ medium: null });
	});

	it("PUT /:id updates a work's medium in place", async () => {
		await ctx.app.close();
		ctx = await buildApp([WICKED_ROW]);
		const res = await ctx.app.inject({
			method: "PUT",
			url: `/entities/${ID}`,
			payload: { ...WICKED, medium: "movie" },
		});
		expect(res.statusCode).toBe(200);
		expect(res.json()).toMatchObject({ kind: "work", medium: "movie" });
		expect(ctx.db.update.mock.calls.map((call: unknown[]) => call[0])).toEqual([
			coreEntityWork,
			coreEntity,
			coreNode,
		]);
		expect(ctx.db.insert).not.toHaveBeenCalled();
	});

	it("PUT /:id 404s when no entity has this id", async () => {
		const res = await ctx.app.inject({ method: "PUT", url: `/entities/${ID}`, payload: CARROLL });
		expect(res.statusCode).toBe(404);
		expect(ctx.db.update).not.toHaveBeenCalled();
	});

	it("DELETE /:id deletes the entity's node", async () => {
		await ctx.app.close();
		ctx = await buildApp([CARROLL_ROW]);
		const res = await ctx.app.inject({ method: "DELETE", url: `/entities/${ID}` });
		expect(res.statusCode).toBe(204);
		expect(ctx.db.delete).toHaveBeenCalledWith(coreNode);
	});

	it("DELETE /:id 404s when no entity has this id", async () => {
		const res = await ctx.app.inject({ method: "DELETE", url: `/entities/${ID}` });
		expect(res.statusCode).toBe(404);
		expect(ctx.db.delete).not.toHaveBeenCalled();
	});

	it("DELETE /:id answers 409 has_dependents when Postgres refuses it (a credit or a link uses the entity)", async () => {
		await ctx.app.close();
		ctx = await buildApp([CARROLL_ROW]);
		const cause = Object.assign(
			new Error('update or delete on table "entity" violates foreign key constraint "role_entity_id_fkey"'),
			{ code: "23503" },
		);
		ctx.db.delete.mockImplementation(() => {
			throw new Error("Failed query", { cause });
		});
		const res = await ctx.app.inject({ method: "DELETE", url: `/entities/${ID}` });
		expect(res.statusCode).toBe(409);
		expect(res.json()).toMatchObject({ code: "has_dependents" });
	});

	it("POST / stays a 500 when an insert references an unknown row", async () => {
		await ctx.app.close();
		ctx = await buildApp([CARROLL_ROW]);
		const cause = Object.assign(
			new Error('insert or update on table "entity" violates foreign key constraint "entity_id_node_id_fkey"'),
			{ code: "23503" },
		);
		ctx.db.insert.mockImplementation(() => {
			throw new Error("Failed query", { cause });
		});
		const { id: _id, ...body } = CARROLL;
		const res = await ctx.app.inject({ method: "POST", url: "/entities", payload: body });
		expect(res.statusCode).toBe(500);
	});
});
