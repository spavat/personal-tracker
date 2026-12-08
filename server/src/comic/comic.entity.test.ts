import { describe, expect, it } from "vitest";

import { toContributorRows, toReading, toWork, type WorkRow } from "./comic.entity.js";

const reading = {
	id: "r1",
	editionId: "e1",
	unit: "volume" as const,
	number: "01",
	title: null,
	date: "2026-05-10",
	tags: [],
	createdAt: "2026-05-10T10:00:00",
};

describe("toReading", () => {
	it("answers the creation time as `created`", () => {
		expect(toReading(reading)).toEqual({ ...reading, createdAt: undefined, created: "2026-05-10T10:00:00" });
	});
});

describe("toWork", () => {
	it("flattens the credits of the work and of its editions", () => {
		const row: WorkRow = {
			id: "w1",
			kind: "manga",
			title: "One Piece",
			altTitle: null,
			demographic: "shonen",
			genres: [],
			status: "in-progress",
			publisher: { id: "p1", name: "Shūeisha" },
			links: [],
			coverKey: "personal-tracker/comic/work/w1.ab12cd34.avif",
			series: [
				{
					position: 2,
					positionLabel: "Colored",
					series: {
						id: "s2",
						title: "One Piece",
						parentItems: [{ series: { id: "s3", title: "Shōnen Jump" } }, { series: null }],
					},
				},
				// a deleted series
				{ position: 1, positionLabel: null, series: null },
				{ position: 1, positionLabel: "1", series: { id: "s1", title: "Eiichirō Oda", parentItems: [] } },
			],
			contributors: [{ role: "author", creditedAs: "Oda", entity: { id: "a1", name: "Eiichirô ODA" } }],
			editions: [
				{
					id: "e1",
					title: null,
					name: null,
					language: "fr",
					publisher: null,
					format: "print",
					platform: null,
					contributors: [{ creditedAs: null, entity: { id: "t1", name: "Sylvain Chollet" } }],
					readings: [reading],
				},
			],
		};
		const work = toWork(row);
		expect(work.contributors).toEqual([
			{ role: "author", entityId: "a1", name: "Eiichirô ODA", creditedAs: "Oda" },
		]);
		expect(work.editions[0].translators).toEqual([{ entityId: "t1", name: "Sylvain Chollet", creditedAs: null }]);
		expect(work.editions[0].readings[0].created).toBe("2026-05-10T10:00:00");
		expect(work.editions[0]).not.toHaveProperty("contributors");
		// the cover served by the images proxy, its version in the URL
		expect(work.cover).toBe("/images/comic/work/w1?v=ab12cd34");
		expect(work).not.toHaveProperty("coverKey");
		// the series it is directly in, by title, with the series holding them
		expect(work.series).toEqual([
			{ id: "s1", title: "Eiichirō Oda", position: 1, positionLabel: "1", parents: [] },
			{
				id: "s2",
				title: "One Piece",
				position: 2,
				positionLabel: "Colored",
				parents: [{ id: "s3", title: "Shōnen Jump" }],
			},
		]);
	});
});

describe("toContributorRows", () => {
	it("numbers the credits within their role and keeps the first of a repeated entity", () => {
		expect(
			toContributorRows([
				{ role: "writer", entityId: "a", creditedAs: null },
				{ role: "artist", entityId: "b", creditedAs: null },
				{ role: "writer", entityId: "a", creditedAs: "again" },
				{ role: "writer", entityId: "c", creditedAs: null },
				{ role: "artist", entityId: "a", creditedAs: null },
			]),
		).toEqual([
			{ role: "writer", entityId: "a", creditedAs: null, order: 0 },
			{ role: "artist", entityId: "b", creditedAs: null, order: 0 },
			{ role: "writer", entityId: "c", creditedAs: null, order: 1 },
			{ role: "artist", entityId: "a", creditedAs: null, order: 1 },
		]);
	});
});
