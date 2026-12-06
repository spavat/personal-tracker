import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { makeFakeDrizzle } from "../../test-support/fake-drizzle.js";
import { buildTestApp } from "../../test-support/test-app.js";
import { ShowModule } from "../show.module.js";
import { SpectaclesRepository } from "./spectacles.repository.js";

const OWNER = { user: { id: "owner" }, session: { id: "session" } };
const SPECTACLE_ID = "00000000-0000-4000-8000-000000000001";
const WORK_ID = "00000000-0000-4000-8000-000000000002";

async function buildApp(builderResult?: unknown) {
	const { db, table } = makeFakeDrizzle({ builderResult });
	const app = await buildTestApp(ShowModule, { drizzle: db, session: OWNER });
	return { app, db, table };
}

describe("show/spectacles routes", () => {
	let ctx: Awaited<ReturnType<typeof buildApp>>;

	beforeEach(async () => {
		ctx = await buildApp();
	});
	afterEach(async () => {
		await ctx.app.close();
	});

	it("GET / lists spectacles", async () => {
		expect((await ctx.app.inject({ method: "GET", url: "/show/spectacles" })).statusCode).toBe(200);
		expect(ctx.table("showSpectacle").findMany).toHaveBeenCalled();
	});

	it("GET /grouped returns 200", async () => {
		expect((await ctx.app.inject({ method: "GET", url: "/show/spectacles/grouped" })).statusCode).toBe(200);
	});

	it("GET /:id rejects an id that is not a uuid", async () => {
		expect((await ctx.app.inject({ method: "GET", url: "/show/spectacles/abc" })).statusCode).toBe(400);
	});

	it("GET /:id 404s for an unknown spectacle", async () => {
		const res = await ctx.app.inject({
			method: "GET",
			url: "/show/spectacles/00000000-0000-4000-8000-000000000005",
		});
		expect(res.statusCode).toBe(404);
		expect(res.json()).toMatchObject({ statusCode: 404, code: "not_found", params: { resource: "spectacle" } });
	});

	it("PUT /:id rejects an invalid link then updates a valid spectacle", async () => {
		const payload = {
			id: SPECTACLE_ID,
			name: "Tosca",
			workId: WORK_ID,
			links: [{ label: "Wikipédia", url: "pas une url" }],
			type: "opera",
			tags: ["verismo"],
		};
		expect(
			(await ctx.app.inject({ method: "PUT", url: `/show/spectacles/${SPECTACLE_ID}`, payload })).statusCode,
		).toBe(400);

		payload.links[0].url = "https://fr.wikipedia.org/wiki/Tosca";
		await ctx.app.close();
		ctx = await buildApp([payload]);
		const res = await ctx.app.inject({ method: "PUT", url: `/show/spectacles/${SPECTACLE_ID}`, payload });
		expect(res.statusCode).toBe(200);
		expect(res.json()).toEqual(payload);
		expect(ctx.db.update).toHaveBeenCalled();
	});

	it("PUT /:id saves the tags trimmed, lowercased, without empty values nor repeats, sorted", async () => {
		const saved = { id: SPECTACLE_ID, name: "Tosca", workId: WORK_ID, type: "opera", tags: ["puccini", "verismo"] };
		await ctx.app.close();
		ctx = await buildApp([saved]);
		const save = vi.spyOn(ctx.app.get(SpectaclesRepository), "save");
		const payload = {
			name: "Tosca",
			workId: WORK_ID,
			type: "opera",
			tags: [" Verismo", "verismo", "  ", "Puccini"],
		};

		const res = await ctx.app.inject({ method: "PUT", url: `/show/spectacles/${SPECTACLE_ID}`, payload });

		expect(res.statusCode).toBe(200);
		expect(save).toHaveBeenCalledWith(expect.objectContaining({ type: "opera", tags: ["puccini", "verismo"] }));
	});

	it("PUT /:id saves a spectacle without type nor tags as none", async () => {
		await ctx.app.close();
		ctx = await buildApp([{ id: SPECTACLE_ID, name: "Tosca", workId: WORK_ID, type: null, tags: [] }]);
		const save = vi.spyOn(ctx.app.get(SpectaclesRepository), "save");
		const payload = { name: "Tosca", workId: WORK_ID };

		const res = await ctx.app.inject({ method: "PUT", url: `/show/spectacles/${SPECTACLE_ID}`, payload });

		expect(res.statusCode).toBe(200);
		expect(save).toHaveBeenCalledWith(expect.objectContaining({ type: null, tags: [] }));
	});

	it("PUT /:id refuses an unknown type (400)", async () => {
		const payload = { name: "Tosca", workId: WORK_ID, type: "rodeo" };
		expect(
			(await ctx.app.inject({ method: "PUT", url: `/show/spectacles/${SPECTACLE_ID}`, payload })).statusCode,
		).toBe(400);
		expect(ctx.db.update).not.toHaveBeenCalled();
	});

	it("PUT /:id 404s when updating an unknown spectacle", async () => {
		const payload = { id: SPECTACLE_ID, name: "Tosca", workId: WORK_ID };
		expect(
			(await ctx.app.inject({ method: "PUT", url: `/show/spectacles/${SPECTACLE_ID}`, payload })).statusCode,
		).toBe(404);
	});

	it("GET /:id answers the creative team sorted by category, then order", async () => {
		const entity = (n: number) => ({
			id: `00000000-0000-4000-8000-00000000010${n}`,
			name: `Artist ${n}`,
			kind: "person",
		});
		const creative = (n: number, category: string, order: number, label: string | null = null) => ({
			id: `00000000-0000-4000-8000-00000000020${n}`,
			spectacleId: SPECTACLE_ID,
			entityId: entity(n).id,
			category,
			label,
			main: true,
			order,
			entity: entity(n),
		});
		ctx.table("showSpectacle").findFirst.mockResolvedValue({
			id: SPECTACLE_ID,
			name: "Tosca",
			workId: WORK_ID,
			description: null,
			descriptionSource: null,
			links: [],
			tracklist: null,
			type: "opera",
			tags: [],
			performance: [],
			models: [],
			mediaLinks: [],
			creatives: [
				creative(1, "lighting", 0),
				creative(2, "direction", 1, "Assistant à la mise en scène"),
				creative(3, "writing", 0, "Livret"),
				creative(4, "direction", 0),
			],
		});

		const res = await ctx.app.inject({ method: "GET", url: `/show/spectacles/${SPECTACLE_ID}` });
		expect(res.statusCode).toBe(200);
		expect(res.json().creatives).toEqual([
			{
				id: creative(3, "", 0).id,
				category: "writing",
				label: "Livret",
				main: true,
				order: 0,
				entity: entity(3),
			},
			{ id: creative(4, "", 0).id, category: "direction", label: null, main: true, order: 0, entity: entity(4) },
			{
				id: creative(2, "", 0).id,
				category: "direction",
				label: "Assistant à la mise en scène",
				main: true,
				order: 1,
				entity: entity(2),
			},
			{ id: creative(1, "", 0).id, category: "lighting", label: null, main: true, order: 0, entity: entity(1) },
		]);
	});
});

describe("show/spectacles creatives", () => {
	const ENTITY_ID = "00000000-0000-4000-8000-000000000101";
	const KEPT_ID = "00000000-0000-4000-8000-000000000201";
	const url = `/show/spectacles/${SPECTACLE_ID}/creatives`;
	const creatives = [
		{ id: KEPT_ID, entityId: ENTITY_ID, category: "direction", label: null, main: true, order: 0 },
		{ entityId: ENTITY_ID, category: "set", label: "Co-scénographie", main: false, order: 0 },
	];
	let ctx: Awaited<ReturnType<typeof buildApp>>;

	afterEach(async () => {
		await ctx.app.close();
	});

	it("PUT replaces the team: the old rows deleted, the kept and new ones inserted, 204", async () => {
		// the spectacle lookup finds it
		ctx = await buildApp([{ id: SPECTACLE_ID }]);
		const res = await ctx.app.inject({ method: "PUT", url, payload: { creatives } });
		expect(res.statusCode).toBe(204);
		expect(ctx.db.transaction).toHaveBeenCalledTimes(1);
		expect(ctx.db.delete).toHaveBeenCalledTimes(1);
		expect(ctx.db.insert).toHaveBeenCalledTimes(1);
	});

	it("PUT with an empty team only deletes", async () => {
		ctx = await buildApp([{ id: SPECTACLE_ID }]);
		expect((await ctx.app.inject({ method: "PUT", url, payload: { creatives: [] } })).statusCode).toBe(204);
		expect(ctx.db.delete).toHaveBeenCalledTimes(1);
		expect(ctx.db.insert).not.toHaveBeenCalled();
	});

	it("PUT 404s for an unknown spectacle, without changing anything", async () => {
		ctx = await buildApp([]);
		const res = await ctx.app.inject({ method: "PUT", url, payload: { creatives } });
		expect(res.statusCode).toBe(404);
		expect(res.json()).toMatchObject({ code: "not_found", params: { resource: "spectacle" } });
		expect(ctx.db.delete).not.toHaveBeenCalled();
	});

	it("PUT refuses an unknown category (400)", async () => {
		ctx = await buildApp([{ id: SPECTACLE_ID }]);
		const payload = { creatives: [{ ...creatives[1], category: "catering" }] };
		expect((await ctx.app.inject({ method: "PUT", url, payload })).statusCode).toBe(400);
		expect(ctx.db.delete).not.toHaveBeenCalled();
	});

	it("PUT is owner only (401 for a visitor)", async () => {
		const { db } = makeFakeDrizzle();
		const app = await buildTestApp(ShowModule, { drizzle: db });
		ctx = { app, db, table: () => ({}) as never };
		expect((await app.inject({ method: "PUT", url, payload: { creatives } })).statusCode).toBe(401);
		expect(db.delete).not.toHaveBeenCalled();
	});
});
