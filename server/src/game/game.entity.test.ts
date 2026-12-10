import { describe, expect, it } from "vitest";

import {
	buildPlay,
	cleanStoreIds,
	toReport,
	toTaxonomy,
	sortPlaysDesc as sortPlaysDescStrict,
	toManualPlay,
} from "./game.entity.js";

// the fixtures below only carry the fields sortPlaysDesc actually reads
const sortPlaysDesc = sortPlaysDescStrict as (
	a: { date: string; created?: string },
	b: { date: string; created?: string },
) => number;

describe("buildPlay", () => {
	it("keeps the input fields and stamps a fresh id and created timestamp", () => {
		const play = buildPlay({ date: "2024-06-01", comment: "great", duration: 120 });

		expect(play).toMatchObject({ date: "2024-06-01", comment: "great", duration: 120 });
		expect(play.id).toEqual(expect.any(String));
		expect(play.created).toEqual(expect.any(String));
	});

	it("regenerates the id even when the input already has one", () => {
		const play = buildPlay({ id: "provided-id", date: "2024-06-01" } as never);
		expect(play.id).not.toBe("provided-id");
	});

	it("returns a different id on each call", () => {
		expect(buildPlay({ date: "2024-06-01" } as never).id).not.toBe(buildPlay({ date: "2024-06-01" } as never).id);
	});
});

describe("cleanStoreIds", () => {
	it("drops empty store ids and keeps the filled ones", () => {
		expect(cleanStoreIds({ steam: "1942280", gog: "", epic: undefined })).toEqual({ steam: "1942280" });
	});

	it("is empty without store ids", () => {
		expect(cleanStoreIds(undefined)).toEqual({});
	});
});

describe("toManualPlay", () => {
	it("turns an auto play into a manual one", () => {
		expect(toManualPlay({ id: "p1", auto: true, origin: "steam" })).toEqual({
			id: "p1",
			auto: false,
			origin: "steam",
		});
	});

	it("leaves a manual play untouched", () => {
		const play: { id: string; origin: string; auto?: boolean } = { id: "p1", origin: "ps5" };
		expect(toManualPlay(play)).toBe(play);
	});
});

describe("sortPlaysDesc", () => {
	it("orders by date descending", () => {
		const plays = [{ date: "2024-01-01" }, { date: "2024-03-01" }, { date: "2024-02-01" }];
		expect([...plays].sort(sortPlaysDesc).map((p) => p.date)).toEqual(["2024-03-01", "2024-02-01", "2024-01-01"]);
	});

	it("breaks ties on created descending", () => {
		const a = { date: "2024-01-01", created: "2024-01-01T08:00:00" };
		const b = { date: "2024-01-01", created: "2024-01-01T20:00:00" };
		expect([a, b].sort(sortPlaysDesc)).toEqual([b, a]);
	});

	it("tolerates a missing created on a tie", () => {
		const a = { date: "2024-01-01" };
		const b = { date: "2024-01-01", created: "2024-01-01T20:00:00" };
		expect([a, b].sort(sortPlaysDesc)).toEqual([b, a]);
	});
});

describe("toTaxonomy", () => {
	it("gives each genre with the subgenres used under it, sorted", () => {
		expect(
			toTaxonomy([
				{ genre: "Rogue-lite", subgenres: ["Deckbuilder"] },
				{ genre: "RPG", subgenres: ["Action RPG", "Open world"] },
				{ genre: "Rogue-lite", subgenres: ["Action", "Deckbuilder"] },
				{ genre: "Sport", subgenres: [] },
				{ genre: null, subgenres: [] },
			]),
		).toEqual({
			genres: [
				{ genre: "Rogue-lite", subgenres: ["Action", "Deckbuilder"] },
				{ genre: "RPG", subgenres: ["Action RPG", "Open world"] },
				{ genre: "Sport", subgenres: [] },
			],
		});
	});
});

describe("toReport", () => {
	it("sums the time, shares it by platform, genre and month, and ranks the games by time", () => {
		expect(
			toReport([
				{
					id: "a",
					name: "Hades",
					header: "/images/game/a/header",
					genre: "Rogue-lite",
					plays: [
						{ date: "2026-01-10", duration: 120, origin: "steam" },
						{ date: "2026-03-02", duration: 60, origin: "switch" },
					],
				},
				{
					id: "b",
					name: "Celeste",
					genre: null,
					plays: [
						{ date: "2026-03-02", duration: 60 },
						{ date: "2026-03-05", origin: "steam" },
					],
				},
				{ id: "c", name: "Abzû", genre: "Aventure", plays: [{ date: "2026-04-01" }] },
			]),
		).toEqual({
			summary: { minutes: 240, games: 3, days: 4 },
			platformDistribution: [
				{ name: "steam", minutes: 120, percent: 50 },
				{ name: "", minutes: 60, percent: 25 },
				{ name: "switch", minutes: 60, percent: 25 },
			],
			// a genre without time is left out
			genreDistribution: [
				{ name: "Rogue-lite", minutes: 180, percent: 75 },
				{ name: "", minutes: 60, percent: 25 },
			],
			monthDistribution: [120, 0, 120, 0, 0, 0, 0, 0, 0, 0, 0, 0].map((minutes, index) => ({
				month: index + 1,
				minutes,
			})),
			games: [
				{ id: "a", name: "Hades", header: "/images/game/a/header", minutes: 180 },
				{ id: "b", name: "Celeste", header: null, minutes: 60 },
				{ id: "c", name: "Abzû", header: null, minutes: 0 },
			],
		});
	});

	it("answers an empty report for a period without plays", () => {
		expect(toReport([])).toMatchObject({
			summary: { minutes: 0, games: 0, days: 0 },
			platformDistribution: [],
			genreDistribution: [],
			games: [],
		});
	});
});
