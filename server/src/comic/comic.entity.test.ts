import { describe, expect, it } from "vitest";

import {
	buildReport,
	type ReportReadingRow,
	toContributorRows,
	toReading,
	toWork,
	type WorkRow,
} from "./comic.entity.js";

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

describe("buildReport", () => {
	const onePiece: ReportReadingRow = {
		workId: "op",
		title: "One Piece",
		kind: "manga",
		demographic: "shonen",
		status: "in-progress",
		coverKey: "personal-tracker/comic/work/op.ab12.avif",
		language: "fr",
		unit: "volume",
		date: "2026-05-10",
	};
	const saga: ReportReadingRow = {
		...onePiece,
		workId: "saga",
		title: "Saga",
		kind: "comic",
		demographic: null,
		status: "abandoned",
		coverKey: null,
		language: "en",
		unit: "issue",
	};

	it("counts the readings by unit, a reread again, and the distinct works and days", () => {
		const report = buildReport([
			onePiece,
			{ ...onePiece, date: "2026-05-11" },
			// read again
			{ ...onePiece, date: "2026-05-11" },
			{ ...onePiece, unit: "chapter", date: "2026-06-01" },
			saga,
		]);

		expect(report.summary).toEqual({
			units: { volume: 3, chapter: 1, issue: 1, episode: 0 },
			works: 2,
			days: 3,
		});
	});

	it("weighs a volume as 10 chapters, an issue or an episode as 1", () => {
		const report = buildReport([
			onePiece,
			{ ...onePiece, unit: "chapter" },
			saga,
			{ ...saga, workId: "lore", title: "Lore Olympus", kind: "webtoon", unit: "episode" },
		]);

		expect(report.kindDistribution).toEqual([
			{ name: "manga", weight: 11, percent: 85 },
			{ name: "comic", weight: 1, percent: 8 },
			{ name: "webtoon", weight: 1, percent: 8 },
		]);
		expect(report.languageDistribution).toEqual([
			{ name: "fr", weight: 11, percent: 85 },
			{ name: "en", weight: 2, percent: 15 },
		]);
	});

	it("shares the demographics over the manga only, without one as an empty name", () => {
		const report = buildReport([
			onePiece,
			{ ...onePiece, workId: "frieren", demographic: null },
			{ ...onePiece, workId: "tomie", demographic: "seinen" },
			{ ...onePiece, workId: "tomie", demographic: "seinen" },
			saga,
		]);

		expect(report.demographicDistribution).toEqual([
			{ name: "seinen", weight: 20, percent: 50 },
			{ name: "", weight: 10, percent: 25 },
			{ name: "shonen", weight: 10, percent: 25 },
		]);
	});

	it("ranks the works by weight, with their units, cover and most read language", () => {
		const report = buildReport([
			saga,
			{ ...saga, language: "fr", unit: "volume" },
			onePiece,
			{ ...onePiece, unit: "chapter" },
		]);

		expect(report.works).toEqual([
			{
				id: "op",
				title: "One Piece",
				kind: "manga",
				cover: "/images/comic/work/op?v=ab12",
				status: "in-progress",
				language: "fr",
				weight: 11,
				units: { volume: 1, chapter: 1, issue: 0, episode: 0 },
			},
			{
				id: "saga",
				title: "Saga",
				kind: "comic",
				cover: null,
				status: "abandoned",
				language: "fr",
				weight: 11,
				units: { volume: 1, chapter: 0, issue: 1, episode: 0 },
			},
		]);
	});

	it("answers empty shares without reading", () => {
		expect(buildReport([])).toEqual({
			summary: { units: { volume: 0, chapter: 0, issue: 0, episode: 0 }, works: 0, days: 0 },
			kindDistribution: [],
			demographicDistribution: [],
			languageDistribution: [],
			works: [],
		});
	});
});
