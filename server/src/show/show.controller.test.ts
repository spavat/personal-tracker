import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ShowModule } from "../show/show.module.js";
import { makeFakeDrizzle } from "../test-support/fake-drizzle.js";
import { buildTestApp } from "../test-support/test-app.js";

const OWNER = { user: { id: "owner" }, session: { id: "session" } };

async function buildApp(builderResult?: unknown) {
	const { db } = makeFakeDrizzle({ builderResult });
	const app = await buildTestApp(ShowModule, { drizzle: db, session: OWNER });
	return { app, db };
}

describe("show root routes", () => {
	let ctx: Awaited<ReturnType<typeof buildApp>>;

	beforeEach(async () => {
		ctx = await buildApp();
	});
	afterEach(async () => {
		await ctx.app.close();
	});

	it("GET /search returns an empty list when nothing matches", async () => {
		const res = await ctx.app.inject({ method: "GET", url: "/show/search?search=tosca" });
		expect(res.statusCode).toBe(200);
		expect(res.json()).toEqual([]);
	});

	it("GET /reports requires a period", async () => {
		expect((await ctx.app.inject({ method: "GET", url: "/show/reports" })).statusCode).toBe(400);
	});

	it("GET /reports returns a schema-valid empty report", async () => {
		const res = await ctx.app.inject({ method: "GET", url: "/show/reports?from=2024-01-01&to=2024-12-31" });
		expect(res.statusCode).toBe(200);
		expect(res.json()).toEqual({
			hasData: false,
			stats: {
				spectacles: 0,
				performances: 0,
				newSpectacles: 0,
				countryDistribution: [],
				typeDistribution: [],
				tagDistribution: [],
			},
			periodList: [],
			totalList: [],
		});
	});

	it("GET /tags answers the tags used, each once, sorted", async () => {
		await ctx.app.close();
		ctx = await buildApp([{ tags: ["parodie", "jukebox"] }, { tags: [] }, { tags: ["jukebox", "biopic"] }]);
		const res = await ctx.app.inject({ method: "GET", url: "/show/tags" });
		expect(res.statusCode).toBe(200);
		expect(res.json()).toEqual(["biopic", "jukebox", "parodie"]);
	});

	it("GET /tags is owner only (401 for a visitor)", async () => {
		const { db } = makeFakeDrizzle();
		const app = await buildTestApp(ShowModule, { drizzle: db });
		expect((await app.inject({ method: "GET", url: "/show/tags" })).statusCode).toBe(401);
		await app.close();
	});
});
