import { describe, expect, it } from "vitest";

import { buildPlay, cleanStoreIds, sortPlaysDesc as sortPlaysDescStrict, toManualPlay } from "./game.entity.js";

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
