import { describe, expect, it } from "vitest";

import type { MongoManga, MongoReading } from "./comic-migration.utils.js";

import { splitNames, toComicRows } from "./comic-migration.utils.js";

const reading = (fields: Partial<MongoReading> & Pick<MongoReading, "id" | "name">): MongoReading => ({
	language: "fr",
	origin: "Digital",
	type: "volume",
	date: "2026-05-10",
	created: "2026-05-10T10:00:00",
	...fields,
});
const manga = (fields: Partial<MongoManga> & Pick<MongoManga, "id">): MongoManga => ({
	title: "One Piece",
	status: "in-progress",
	readings: [],
	...fields,
});
const ids = () => {
	let n = 0;
	return () => `e${++n}`;
};

describe("splitNames", () => {
	it("trims, splits the names joined by a slash and drops the junk ones", () => {
		expect(splitNames([" Makoto YUKIMURA", "YOTSUBA Makoto / MIKUNI Mizuki", "a", ""])).toEqual([
			"Makoto YUKIMURA",
			"YOTSUBA Makoto",
			"MIKUNI Mizuki",
		]);
	});
});

describe("toComicRows", () => {
	it("maps a manga to a work, empty strings becoming NULL", () => {
		const { works } = toComicRows([
			manga({
				id: "m1",
				titleEnglish: "",
				type: "Shonen",
				genres: ["aventure", ""],
				links: [
					{ name: "Manga-News", url: "https://www.manga-news.com/x" },
					{ name: "Vide", url: "" },
				],
			}),
		]);
		expect(works).toEqual([
			{
				id: "m1",
				kind: "manga",
				title: "One Piece",
				altTitle: null,
				demographic: "shonen",
				genres: ["aventure"],
				status: "in-progress",
				links: [{ name: "Manga-News", url: "https://www.manga-news.com/x" }],
			},
		]);
	});

	it("migrates Supergirl as a comic, without demographic", () => {
		const { works } = toComicRows([manga({ id: "6ac9000c-69f7-4239-9c75-dc39593a6a2f", type: "Shonen" })]);
		expect(works[0]).toMatchObject({ kind: "comic", demographic: null });
	});

	it("credits author, scenario and art as author, writer and artist, in order", () => {
		const { credits } = toComicRows([manga({ id: "m1", author: ["A", "a"], scenario: ["W1 / W2"], art: ["X"] })]);
		expect(credits).toEqual([
			{ workId: "m1", role: "author", name: "A", order: 0 },
			{ workId: "m1", role: "writer", name: "W1", order: 0 },
			{ workId: "m1", role: "writer", name: "W2", order: 1 },
			{ workId: "m1", role: "artist", name: "X", order: 0 },
		]);
	});

	it("creates one edition per language, origin and edition text, in the order of the first reading", () => {
		const { editions, readings } = toComicRows(
			[
				manga({
					id: "m1",
					readings: [
						reading({
							id: "r3",
							name: "1101",
							type: "chapter",
							origin: "MangaPlus",
							created: "2026-03-01T10:00:00",
						}),
						reading({ id: "r1", name: "01", edition: "", created: "2026-01-01T10:00:00" }),
						reading({ id: "r2", name: "02", created: "2026-02-01T10:00:00", contextTags: ["train", " "] }),
						reading({
							id: "r4",
							name: "01",
							edition: "Intégrale",
							title: "Tome 1",
							created: "2026-04-01T10:00:00",
						}),
					],
				}),
			],
			ids(),
		);
		expect(editions).toEqual([
			{
				id: "e1",
				workId: "m1",
				name: null,
				language: "fr",
				format: "digital",
				platform: null,
				createdAt: new Date("2026-01-01T10:00:00Z"),
			},
			{
				id: "e2",
				workId: "m1",
				name: null,
				language: "fr",
				format: "digital",
				platform: "MangaPlus",
				createdAt: new Date("2026-03-01T10:00:00Z"),
			},
			{
				id: "e3",
				workId: "m1",
				name: "Intégrale",
				language: "fr",
				format: "digital",
				platform: null,
				createdAt: new Date("2026-04-01T10:00:00Z"),
			},
		]);
		expect(
			readings.map(({ id, editionId, unit, number, title, tags }) => ({
				id,
				editionId,
				unit,
				number,
				title,
				tags,
			})),
		).toEqual([
			{ id: "r1", editionId: "e1", unit: "volume", number: "01", title: null, tags: [] },
			{ id: "r2", editionId: "e1", unit: "volume", number: "02", title: null, tags: ["train"] },
			{ id: "r3", editionId: "e2", unit: "chapter", number: "1101", title: null, tags: [] },
			{ id: "r4", editionId: "e3", unit: "volume", number: "01", title: "Tome 1", tags: [] },
		]);
		expect(readings[0]).toMatchObject({ date: "2026-05-10", createdAt: "2026-01-01T10:00:00" });
	});

	it("maps every origin to a format and a platform", () => {
		const origins = ["Livre", "Digital", "MangaPlus", "Manga-Nova", "Scantrad", "Scans"];
		const { editions } = toComicRows(
			[manga({ id: "m1", readings: origins.map((origin, i) => reading({ id: `r${i}`, name: "01", origin })) })],
			ids(),
		);
		expect(editions.map(({ format, platform }) => [format, platform])).toEqual([
			["print", null],
			["digital", null],
			["digital", "MangaPlus"],
			["digital", "Manga-Nova"],
			["scan", "Scantrad"],
			["scan", null],
		]);
	});

	it("refuses an unknown origin or type", () => {
		expect(() =>
			toComicRows([manga({ id: "m1", readings: [reading({ id: "r1", name: "1", origin: "Other" })] })]),
		).toThrow("unknown origin Other");
		expect(() => toComicRows([manga({ id: "m1", type: "Hentai" })])).toThrow("unknown type Hentai");
	});
});
