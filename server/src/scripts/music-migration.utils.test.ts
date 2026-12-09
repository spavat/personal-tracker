import { describe, expect, it } from "vitest";

import type { MongoGenreGroup, MongoListening } from "./music-migration.utils.js";

import { toMusicRows } from "./music-migration.utils.js";

const listening = (fields: Partial<MongoListening> & Pick<MongoListening, "id">): MongoListening => ({
	listeningDate: "2026-05-10",
	artist: ["Cascada"],
	album: "Perfect Day",
	releaseDate: "2007-12-03",
	duration: 53,
	genre: "Dance",
	created: "2026-05-10T10:00:00",
	...fields,
});
const ids = () => {
	let n = 0;
	return () => `g${++n}`;
};
const ROCK: MongoGenreGroup = { id: "rock", name: "Rock", genres: ["Rock", "Rock français", "Ska celtique"] };
const CHANSON: MongoGenreGroup = { id: "chanson", name: "Chanson française", genres: ["Ska celtique"] };

describe("toMusicRows - genres", () => {
	it("makes each group a parent, its genres children, the other genres used parentless", () => {
		const { genres } = toMusicRows(
			[listening({ id: "a", genre: "Rock français" }), listening({ id: "b", album: "B", genre: "Dance" })],
			[ROCK],
			ids(),
		);
		expect(genres).toEqual([
			{ id: "g1", name: "Rock", parentId: null },
			{ id: "g2", name: "Rock français", parentId: "g1" },
			{ id: "g3", name: "Ska celtique", parentId: "g1" },
			{ id: "g4", name: "Dance", parentId: null },
		]);
	});

	it("keeps a genre listed in two groups under the last one, and reports it", () => {
		const { genres, report } = toMusicRows([], [ROCK, CHANSON], ids());
		expect(genres.find(({ name }) => name === "Ska celtique")).toMatchObject({ parentId: "g2" });
		expect(report.genreInSeveralGroups).toEqual([
			{ genre: "Ska celtique", groups: ["Rock", "Chanson française"], kept: "Chanson française" },
		]);
	});

	it("merges the spellings of a genre differing by case, the group's name first", () => {
		const { genres, albums, report } = toMusicRows(
			[listening({ id: "a", genre: "rock" }), listening({ id: "b", album: "B", genre: "ROCK" })],
			[ROCK],
			ids(),
		);
		expect(genres.filter(({ name }) => name.toLowerCase() === "rock")).toEqual([
			{ id: "g1", name: "Rock", parentId: null },
		]);
		expect(albums.map(({ genreId }) => genreId)).toEqual(["g1", "g1"]);
		expect(report.mergedGenres).toEqual([{ spellings: ["Rock", "rock", "ROCK"], kept: "Rock" }]);
	});
});

describe("toMusicRows - albums", () => {
	it("groups the listenings of an album, its id the oldest listening's, its fields the most recent's", () => {
		const { albums, listenings } = toMusicRows(
			[
				listening({ id: "new", listeningDate: "2026-07-15", releaseDate: "2007", genre: "Eurodance" }),
				listening({ id: "old", listeningDate: "2024-02-07" }),
			],
			[],
			ids(),
		);
		expect(albums).toEqual([
			{ id: "old", title: "Perfect Day", releaseDate: "2007", duration: 53, genreId: "g1", compilation: false },
		]);
		expect(listenings.map(({ id, albumId }) => [id, albumId])).toEqual([
			["new", "old"],
			["old", "old"],
		]);
	});

	it("tells albums apart by title, and by artist ignoring case and accents", () => {
		const { albums, artists, report } = toMusicRows(
			[
				listening({ id: "a", artist: ["Ace of Base"], album: "The Golden Ratio" }),
				listening({ id: "b", artist: ["Ace Of Base"], album: "The Golden Ratio", listeningDate: "2026-06-01" }),
				listening({ id: "c", artist: ["Ace of Base"], album: "The Golden Ratio (Deluxe)" }),
			],
			[],
			ids(),
		);
		expect(albums.map(({ title }) => title)).toEqual(["The Golden Ratio", "The Golden Ratio (Deluxe)"]);
		expect(artists.map(({ name }) => name)).toEqual(["Ace of Base", "Ace of Base"]);
		expect(report.mergedArtists).toEqual([{ spellings: ["Ace of Base", "Ace Of Base"], kept: "Ace of Base" }]);
	});

	it("keeps Rose and Rosé apart", () => {
		const { albums, artists, report } = toMusicRows(
			[
				listening({ id: "a", artist: ["Rose"], album: "Rose Movie" }),
				listening({ id: "b", artist: ["Rosé"], album: "rosie" }),
			],
			[],
			ids(),
		);
		expect(albums).toHaveLength(2);
		expect(artists.map(({ name }) => name)).toEqual(["Rose", "Rosé"]);
		expect(report.mergedArtists).toEqual([]);
	});

	it("credits the artists in order, once each", () => {
		const { artists } = toMusicRows(
			[listening({ id: "a", artist: ["Skarra Mucci", "Manudigital", "skarra mucci"] })],
			[],
			ids(),
		);
		expect(artists).toEqual([
			{ albumId: "a", name: "Skarra Mucci", order: 0 },
			{ albumId: "a", name: "Manudigital", order: 1 },
		]);
	});

	it("stores no release date when it is empty, and the compilation flag", () => {
		const { albums } = toMusicRows([listening({ id: "a", releaseDate: "", compilation: true })], [], ids());
		expect(albums[0]).toMatchObject({ releaseDate: null, compilation: true });
	});

	it("reports the fields its listenings disagree on", () => {
		const { report } = toMusicRows(
			[
				listening({ id: "a", listeningDate: "2026-01-01", genre: "Punk Rock" }),
				listening({ id: "b", listeningDate: "2025-01-01", genre: "Rock" }),
			],
			[],
			ids(),
		);
		expect(report.disagreements).toEqual([
			{
				album: "Perfect Day",
				artists: ["Cascada"],
				field: "genre",
				values: ["Punk Rock", "Rock"],
				kept: "Punk Rock",
			},
		]);
	});
});

describe("toMusicRows - listenings", () => {
	it("takes the longest listening as the album's duration, a shorter one by more than 2 minutes is partial", () => {
		const { albums, listenings, report } = toMusicRows(
			[
				listening({ id: "a", listeningDate: "2025-10-24", duration: 18 }),
				listening({ id: "b", listeningDate: "2026-06-02", duration: 66 }),
				listening({ id: "c", listeningDate: "2026-07-01", duration: 64 }),
			],
			[],
			ids(),
		);
		expect(albums[0].duration).toBe(66);
		expect(listenings.map(({ id, duration }) => [id, duration])).toEqual([
			["a", 18],
			["b", null],
			["c", null],
		]);
		expect(report.partialListenings).toEqual([
			{ album: "Perfect Day", artists: ["Cascada"], date: "2025-10-24", duration: 18, albumDuration: 66 },
		]);
	});

	it("keeps the date, the context tags and the creation time", () => {
		const { listenings } = toMusicRows(
			[listening({ id: "a", contextTags: ["sport"], created: "2026-12-07T16:41:08.16924707" })],
			[],
			ids(),
		);
		expect(listenings).toEqual([
			{
				id: "a",
				albumId: "a",
				date: "2026-05-10",
				duration: null,
				contextTags: ["sport"],
				createdAt: "2026-12-07T16:41:08.16924707",
			},
		]);
	});
});
