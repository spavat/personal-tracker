import type { NestNodeApplication } from "@nestjs/platform-node";

import { afterEach, describe, expect, it } from "vitest";

import {
	comicEdition,
	comicReading,
	comicSeries,
	comicSeriesItem,
	comicWork,
	comicWorkContributor,
	coreNode,
} from "../database/schema.js";
import { makeFakeDrizzle } from "../test-support/fake-drizzle.js";
import { buildTestApp } from "../test-support/test-app.js";
import { ComicModule } from "./comic.module.js";

const WORK_UUID = "11111111-1111-4111-8111-111111111111";
const EDITION_UUID = "22222222-2222-4222-8222-222222222222";
const READING_UUID = "33333333-3333-4333-8333-333333333333";
const ENTITY_UUID = "44444444-4444-4444-8444-444444444444";
const SERIES_UUID = "55555555-5555-4555-8555-555555555555";
const CHILD_SERIES_UUID = "66666666-6666-4666-8666-666666666666";
const OWNER = { user: { id: "owner" }, session: { id: "session" } };

// The work row the writes read back
const workRow = {
	id: WORK_UUID,
	kind: "manga",
	title: "One Piece",
	altTitle: null,
	demographic: "shonen",
	genres: [],
	status: "in-progress",
	publisher: null,
	links: [],
	contributors: [{ role: "author", creditedAs: null, entity: { id: ENTITY_UUID, name: "Eiichirô ODA" } }],
	editions: [],
	series: [],
};
const WORK_BODY = {
	kind: "manga",
	title: "One Piece",
	status: "in-progress",
	demographic: "shonen",
	contributors: [{ role: "author", entityId: ENTITY_UUID, creditedAs: null }],
};

const tablesOf = (fn: { mock: { calls: unknown[][] } }) => fn.mock.calls.map((call) => call[0]);

async function setup(session: unknown = OWNER, builderResult?: unknown) {
	const { db, table } = makeFakeDrizzle({ builderResult });
	const app = await buildTestApp(ComicModule, { drizzle: db, session });
	return { app, db, works: table("comicWork") };
}

describe("ComicController", () => {
	let app: NestNodeApplication;

	afterEach(async () => {
		await app.close();
	});

	describe("auth", () => {
		it("lets an anonymous visitor read the list and the details", async () => {
			const ctx = await setup(null);
			app = ctx.app;
			ctx.works.findFirst.mockResolvedValue(workRow);

			expect((await app.inject({ method: "GET", url: "/comic/works?withReadings=true" })).statusCode).toBe(200);
			expect((await app.inject({ method: "GET", url: `/comic/works/${WORK_UUID}` })).json()).toMatchObject({
				title: "One Piece",
				contributors: [{ role: "author", name: "Eiichirô ODA" }],
			});
		});

		it("rejects an anonymous write with 401", async () => {
			const ctx = await setup(null);
			app = ctx.app;

			const res = await app.inject({ method: "POST", url: "/comic/works", payload: { work: WORK_BODY } });

			expect(res.statusCode).toBe(401);
			expect(ctx.db.insert).not.toHaveBeenCalled();
		});
	});

	describe("validation", () => {
		it("rejects a non-uuid work id", async () => {
			({ app } = await setup());
			expect((await app.inject({ method: "GET", url: "/comic/works/nope" })).statusCode).toBe(400);
		});

		it("rejects a demographic on a work that isn't a manga", async () => {
			({ app } = await setup());
			const res = await app.inject({
				method: "PUT",
				url: `/comic/works/${WORK_UUID}`,
				payload: { ...WORK_BODY, kind: "bd" },
			});
			expect(res.statusCode).toBe(400);
		});

		it("rejects a first reading without an edition", async () => {
			({ app } = await setup());
			const res = await app.inject({
				method: "POST",
				url: "/comic/works",
				payload: { work: WORK_BODY, reading: { unit: "volume", number: "01", date: "2026-05-10" } },
			});
			expect(res.statusCode).toBe(400);
		});

		// past the 100kb body limit: refused by the validation (a demographic on a BD), not as too large (413)
		it("accepts a cover of several MB sent as a data URI, on the creation and the update", async () => {
			({ app } = await setup());
			const cover = `data:image/png;base64,${"A".repeat(6 * 1024 * 1024)}`;
			const work = { ...WORK_BODY, kind: "bd", cover };
			const created = await app.inject({ method: "POST", url: "/comic/works", payload: { work } });
			expect(created.statusCode).toBe(400);
			const updated = await app.inject({ method: "PUT", url: `/comic/works/${WORK_UUID}`, payload: work });
			expect(updated.statusCode).toBe(400);
		});

		it("rejects a reading without its edition or date", async () => {
			({ app } = await setup());
			const res = await app.inject({
				method: "POST",
				url: `/comic/works/${WORK_UUID}/readings`,
				payload: { unit: "volume", number: "01" },
			});
			expect(res.statusCode).toBe(400);
		});
	});

	it("GET /entities/:entityId is public, and rejects a non-uuid id", async () => {
		const ctx = await setup(null, []);
		app = ctx.app;
		const res = await app.inject({ method: "GET", url: `/comic/entities/${SERIES_UUID}` });
		expect(res.statusCode).toBe(200);
		expect(res.json()).toEqual([]);
		expect((await app.inject({ method: "GET", url: "/comic/entities/nope" })).statusCode).toBe(400);
	});

	it("GET /report is open to visitors, needs its period, and weighs the readings", async () => {
		const reading = {
			unit: "volume",
			date: "2026-05-10",
			language: "fr",
			workId: WORK_UUID,
			title: "One Piece",
			kind: "manga",
			demographic: "shonen",
			status: "in-progress",
			coverKey: null,
		};
		const url = "/comic/report?from=2026-01-01&to=2026-12-31";
		const anonymous = await setup(null, [reading]);
		expect((await anonymous.app.inject({ method: "GET", url })).statusCode).toBe(200);
		await anonymous.app.close();

		({ app } = await setup(OWNER, [reading, { ...reading, unit: "chapter" }]));
		expect((await app.inject({ method: "GET", url: "/comic/report?from=2026-01-01" })).statusCode).toBe(400);
		const res = await app.inject({ method: "GET", url });
		expect(res.statusCode).toBe(200);
		expect(res.json()).toMatchObject({
			summary: { units: { volume: 1, chapter: 1, issue: 0, episode: 0 }, works: 1, days: 1 },
			works: [{ id: WORK_UUID, weight: 11, language: "fr" }],
		});
	});

	describe("series", () => {
		it("lets an anonymous visitor read the series, not write them", async () => {
			const ctx = await setup(null, [{ id: SERIES_UUID, title: "One Piece" }]);
			app = ctx.app;

			expect((await app.inject({ method: "GET", url: "/comic/series" })).statusCode).toBe(200);
			expect((await app.inject({ method: "GET", url: `/comic/series/${SERIES_UUID}` })).statusCode).toBe(200);
			const write = await app.inject({
				method: "POST",
				url: "/comic/series",
				payload: { title: "x", items: [] },
			});
			expect(write.statusCode).toBe(401);
		});

		it("POST /series creates the node, the series and its items in order: a work and a sub-series", async () => {
			// every select answers this row: 1 work and 1 sub-series found, and no item (no cycle); the series read back
			const ctx = await setup(OWNER, [{ id: SERIES_UUID, title: "One Piece", count: 1 }]);
			app = ctx.app;

			const res = await app.inject({
				method: "POST",
				url: "/comic/series",
				payload: {
					title: "One Piece",
					items: [
						{ kind: "work", workId: WORK_UUID, positionLabel: "1" },
						{ kind: "series", seriesId: CHILD_SERIES_UUID, positionLabel: "Spin-off" },
					],
				},
			});

			expect(res.statusCode).toBe(201);
			expect(res.json()).toMatchObject({ id: SERIES_UUID, title: "One Piece" });
			expect(tablesOf(ctx.db.insert)).toEqual([coreNode, comicSeries, comicSeriesItem]);
		});

		it("PUT /series/:id rewrites the items of a series", async () => {
			const ctx = await setup(OWNER, [{ id: SERIES_UUID, title: "One Piece", count: 1 }]);
			app = ctx.app;

			const res = await app.inject({
				method: "PUT",
				url: `/comic/series/${SERIES_UUID}`,
				payload: { title: "One Piece", items: [{ kind: "work", workId: WORK_UUID, positionLabel: null }] },
			});

			expect(res.statusCode).toBe(200);
			expect(tablesOf(ctx.db.update)).toContain(comicSeries);
			expect(tablesOf(ctx.db.delete)).toEqual([comicSeriesItem]);
			expect(tablesOf(ctx.db.insert)).toEqual([comicSeriesItem]);
		});

		it("rejects a series without title, or an item of an unknown kind", async () => {
			({ app } = await setup());
			for (const payload of [
				{ title: " ", items: [] },
				{ title: "One Piece", items: [{ kind: "book", bookId: WORK_UUID, positionLabel: null }] },
			]) {
				expect((await app.inject({ method: "POST", url: "/comic/series", payload })).statusCode).toBe(400);
			}
		});

		it("GET /series/:id and DELETE /series/:id 404 on an unknown series", async () => {
			const ctx = await setup(OWNER, []);
			app = ctx.app;
			expect((await app.inject({ method: "GET", url: `/comic/series/${SERIES_UUID}` })).statusCode).toBe(404);
			expect((await app.inject({ method: "DELETE", url: `/comic/series/${SERIES_UUID}` })).statusCode).toBe(404);
			expect(ctx.db.delete).not.toHaveBeenCalled();
		});
	});

	describe("wiring", () => {
		it("POST /works creates the node, the work, its contributors, its edition and its reading (201)", async () => {
			// every select answers this row: 1 entity found for the credit check
			const ctx = await setup(OWNER, [{ id: WORK_UUID, count: 1 }]);
			app = ctx.app;
			ctx.works.findFirst.mockResolvedValue(workRow);

			const res = await app.inject({
				method: "POST",
				url: "/comic/works",
				payload: {
					work: WORK_BODY,
					edition: { language: "fr", format: "digital" },
					reading: { unit: "volume", number: "01", date: "2026-05-10" },
				},
			});

			expect(res.statusCode).toBe(201);
			expect(res.json()).toMatchObject({ id: WORK_UUID, title: "One Piece" });
			expect(tablesOf(ctx.db.insert)).toEqual([
				coreNode,
				comicWork,
				comicWorkContributor,
				comicEdition,
				comicReading,
			]);
		});

		it("PUT /works/:id 404s on an unknown work", async () => {
			const ctx = await setup(OWNER, [{ count: 1 }]);
			app = ctx.app;
			const res = await app.inject({ method: "PUT", url: `/comic/works/${WORK_UUID}`, payload: WORK_BODY });
			expect(res.statusCode).toBe(404);
		});

		it("DELETE /works/:id/editions/:editionId answers 409 when the edition has readings, 204 otherwise", async () => {
			let ctx = await setup(OWNER, [{ id: EDITION_UUID, nbReadings: 3 }]);
			app = ctx.app;
			const url = `/comic/works/${WORK_UUID}/editions/${EDITION_UUID}`;
			expect((await app.inject({ method: "DELETE", url })).statusCode).toBe(409);
			await app.close();

			ctx = await setup(OWNER, [{ id: EDITION_UUID, nbReadings: 0 }]);
			app = ctx.app;
			expect((await app.inject({ method: "DELETE", url })).statusCode).toBe(204);
			expect(tablesOf(ctx.db.delete)).toEqual([comicEdition]);
		});

		it("DELETE /works/:id/readings/:readingId answers 404 for an unknown reading", async () => {
			({ app } = await setup());
			const res = await app.inject({
				method: "DELETE",
				url: `/comic/works/${WORK_UUID}/readings/${READING_UUID}`,
			});
			expect(res.statusCode).toBe(404);
		});
	});
});
