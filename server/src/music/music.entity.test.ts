import { describe, expect, it } from "vitest";

import { mapSubGenres } from "./genre.entity.js";
import { getDaysBetween, getDaysForAverageCount, sortByDuration, sortByKey } from "./music.entity.js";

describe("mapSubGenres", () => {
	it("maps every sub-genre to its main genre", () => {
		const groups = [
			{ id: "g1", name: "Rock", genres: ["prog", "metal"] },
			{ id: "g2", name: "Jazz", genres: ["bebop"] },
		];
		expect(mapSubGenres(groups)).toEqual({ prog: "Rock", metal: "Rock", bebop: "Jazz" });
	});
});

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
