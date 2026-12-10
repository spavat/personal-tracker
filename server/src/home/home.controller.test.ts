import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";

import { BookRepository } from "../book/book.repository.js";
import { BroadcastRepository } from "../broadcast/broadcast.repository.js";
import { ComicRepository } from "../comic/comic.repository.js";
import { MusicRepository } from "../music/music.repository.js";
import { makeFakeDrizzle } from "../test-support/fake-drizzle.js";
import { makeCursor, makeFakeMongo } from "../test-support/fake-mongo.js";
import { buildTestApp } from "../test-support/test-app.js";
import { HomeModule } from "./home.module.js";

const OWNER = { user: { id: "owner" }, session: { id: "session" } };

async function buildApp() {
	const { mongo, collection } = makeFakeMongo();
	const { db } = makeFakeDrizzle();
	const app = await buildTestApp(HomeModule, { mongoDb: mongo.db, drizzle: db, session: OWNER });
	return { app, collection, db };
}

function pipelineOf(collection: ReturnType<typeof makeFakeMongo>["collection"], name: string) {
	return (collection(name).aggregate.mock.calls[0] as any)[0] as Record<string, unknown>[];
}

describe("home routes", () => {
	let ctx: Awaited<ReturnType<typeof buildApp>>;

	let findBooks: MockInstance<BookRepository["findAll"]>;
	let findLatestEpisodes: MockInstance<BroadcastRepository["findLatestEpisodes"]>;
	let findComics: MockInstance<ComicRepository["findAll"]>;
	let findListenings: MockInstance<MusicRepository["findAll"]>;

	beforeEach(async () => {
		findBooks = vi.spyOn(BookRepository.prototype, "findAll").mockResolvedValue([]);
		findLatestEpisodes = vi.spyOn(BroadcastRepository.prototype, "findLatestEpisodes").mockResolvedValue([]);
		findComics = vi.spyOn(ComicRepository.prototype, "findAll").mockResolvedValue([]);
		findListenings = vi.spyOn(MusicRepository.prototype, "findAll").mockResolvedValue([] as never);
		ctx = await buildApp();
	});
	afterEach(async () => {
		vi.restoreAllMocks();
		await ctx.app.close();
	});

	it("GET /latest returns empty lists when nothing was done", async () => {
		const res = await ctx.app.inject({ method: "GET", url: "/home/latest" });
		expect(res.statusCode).toBe(200);
		expect(res.json()).toEqual({
			game: [],
			show: [],
			music: [],
			broadcast: [],
			comic: [],
			book: [],
		});
	});

	it("GET /latest asks each domain for its most recent items, limited", async () => {
		await ctx.app.inject({ method: "GET", url: "/home/latest" });

		expect(pipelineOf(ctx.collection, "game")).toEqual(
			expect.arrayContaining([{ $sort: { latestRealPlayDate: -1, latestCreatedDate: -1 } }, { $limit: 3 }]),
		);
		expect(findComics).toHaveBeenCalledWith({
			withReadings: true,
			sortField: "lastReadingDate",
			sortDirection: "desc",
			limit: 6,
		});
		expect(findBooks).toHaveBeenCalledWith({
			withReadingsDetails: false,
			sortField: "lastReadDate",
			sortDirection: "desc",
			limit: 6,
		});
		expect(findLatestEpisodes).toHaveBeenCalledWith(6);
		expect(findListenings).toHaveBeenCalledWith({ limit: 10 });
		expect((ctx.db.query as any).showPerformance.findMany).toHaveBeenCalledWith(
			expect.objectContaining({
				where: expect.objectContaining({ canceled: false }),
				orderBy: { date: "desc" },
				limit: 6,
			}),
		);
	});

	it("GET /latest keeps the game plays, without the catch-ups", async () => {
		await ctx.app.inject({ method: "GET", url: "/home/latest" });

		const pipeline = pipelineOf(ctx.collection, "game");
		expect(pipeline).not.toContainEqual({ $project: { _id: 0, plays: 0 } });
		expect(pipeline.at(-1)).toHaveProperty("$set.plays.$filter.cond", {
			$eq: [{ $type: "$$play.catchUp" }, "missing"],
		});
	});

	it("GET /latest serves the game pictures through the image proxy, not their S3 key", async () => {
		ctx.collection("game").aggregate.mockReturnValue(
			makeCursor([
				{
					id: "g1",
					name: "Hades",
					latestRealPlayDate: "2026-11-09",
					plays: [],
					header: "personal-tracker/game/g1.header.avif",
				},
			]),
		);

		const res = await ctx.app.inject({ method: "GET", url: "/home/latest" });
		expect(res.json().game[0].header).toBe("/images/game/g1/header");
	});

	it("GET /latest answers the listenings with their album", async () => {
		const listening = {
			id: "11111111-1111-4111-8111-111111111111",
			date: "2026-11-10",
			duration: null,
			contextTags: ["train"],
			album: {
				id: "22222222-2222-4222-8222-222222222222",
				title: "OK Computer",
				releaseDate: "1997",
				duration: 53,
				genreId: "33333333-3333-4333-8333-333333333333",
				genre: "Rock",
				compilation: false,
				artists: [
					{
						entityId: "44444444-4444-4444-8444-444444444444",
						name: "Radiohead",
						kind: "group",
						creditedAs: null,
						picture: null,
					},
				],
			},
		};
		// genreGroup and createdAt: internal, left out of the answer
		findListenings.mockResolvedValue([
			{ ...listening, createdAt: new Date(), album: { ...listening.album, genreGroup: "Rock" } },
		] as never);

		const res = await ctx.app.inject({ method: "GET", url: "/home/latest" });
		expect(res.json().music).toEqual([listening]);
	});

	it("GET /latest serves the program profile through the image proxy, not its S3 key", async () => {
		findLatestEpisodes.mockResolvedValue([
			{
				id: "p1",
				name: "Le Masque",
				tracking: "feed",
				credits: [],
				profile: "personal-tracker/broadcast/p1.profile.avif",
				episodes: [
					{
						id: "e1",
						name: "Épisode",
						duration: 60,
						type: "podcast",
						credits: [],
						views: [{ id: "v1", date: "2026-11-11" }],
					},
				],
			},
		]);

		const res = await ctx.app.inject({ method: "GET", url: "/home/latest" });
		expect(res.json().broadcast).toEqual([
			{
				id: "p1",
				name: "Le Masque",
				tracking: "feed",
				credits: [],
				profile: "/images/broadcast/p1.profile",
				episodes: [
					{
						id: "e1",
						name: "Épisode",
						duration: 60,
						type: "podcast",
						credits: [],
						views: [{ id: "v1", date: "2026-11-11" }],
					},
				],
			},
		]);
	});

	it("GET /latest leaves out the games never played and the comics / books never read", async () => {
		ctx.collection("game").aggregate.mockReturnValue(
			makeCursor([
				{ id: "g1", name: "Hades", latestRealPlayDate: "2026-11-09", plays: [] },
				{ id: "g2", name: "Jamais joué", latestRealPlayDate: null, plays: [] },
			]),
		);
		findComics.mockResolvedValue([
			{ id: "w1", title: "Lu", lastReadingDate: "2026-10-01" },
			{ id: "w2", title: "Jamais lu", lastReadingDate: null },
		] as any);
		findBooks.mockResolvedValue([
			{ id: "b1", book: "Lu", lastReadDate: "2026-10-01", readings: [] },
			{ id: "b2", book: "Jamais lu", lastReadDate: null, readings: [] },
		] as any);

		const res = await ctx.app.inject({ method: "GET", url: "/home/latest" });
		expect(res.json().game.map((game: { id: string }) => game.id)).toEqual(["g1"]);
		expect(res.json().comic.map((work: { id: string }) => work.id)).toEqual(["w1"]);
		expect(res.json()["book"].map((book: { id: string }) => book.id)).toEqual(["b1"]);
	});
});
