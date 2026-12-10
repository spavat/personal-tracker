import { describe, expect, it } from "vitest";

import {
	findDuplicateAlbums,
	getDaysBetween,
	getDaysForAverageCount,
	sortByDuration,
	sortByKey,
} from "./music.entity.js";

describe("getDaysBetween", () => {
	it("is inclusive of both ends", () => {
		expect(getDaysBetween("2024-01-01", "2024-01-01")).toBe(1);
		expect(getDaysBetween("2024-01-01", "2024-01-10")).toBe(10);
	});
});

describe("getDaysForAverageCount", () => {
	it("counts the full inclusive span for a period entirely in the past", () => {
		expect(getDaysForAverageCount("2020-01-01", "2020-01-05")).toBe(5);
	});
});

describe("sort helpers", () => {
	it("sortByDuration is descending", () => {
		expect([{ duration: 1 }, { duration: 9 }, { duration: 3 }].sort(sortByDuration).map((d) => d.duration)).toEqual(
			[9, 3, 1],
		);
	});
	it("sortByKey is ascending", () => {
		expect([{ key: "c" }, { key: "a" }, { key: "b" }].sort(sortByKey).map((d) => d.key)).toEqual(["a", "b", "c"]);
	});
});

describe("findDuplicateAlbums", () => {
	const album = (id: string, title: string, artistIds: string[], firstListening: string) => ({
		id,
		title,
		artistIds,
		firstListening,
	});

	it("groups the same title (case ignored) by the same artists (any order), keeping the first listened to", () => {
		expect(
			findDuplicateAlbums([
				album("b", "I Feel", ["x", "y"], "2026-05-14"),
				album("a", "i feel", ["y", "x"], "2025-10-20"),
				album("c", "I FEEL", ["x", "y"], "2026-01-01"),
			]),
		).toEqual([{ keepId: "a", removeIds: ["c", "b"] }]);
	});

	it("leaves the albums by other artists or with another title apart", () => {
		expect(
			findDuplicateAlbums([
				album("a", "I feel", ["x"], "2025-10-20"),
				album("b", "I feel", ["x", "y"], "2026-05-14"),
				album("c", "I feel (deluxe)", ["x"], "2026-05-14"),
			]),
		).toEqual([]);
	});

	it("the same first listening: the smallest id kept", () => {
		expect(
			findDuplicateAlbums([album("b", "2", ["x"], "2024-03-21"), album("a", "2", ["x"], "2024-03-21")]),
		).toEqual([{ keepId: "a", removeIds: ["b"] }]);
	});
});
