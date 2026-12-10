import { Test } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { BadRequestError, NotFoundError } from "../common/errors.js";
import { GenresRepository } from "./genres.repository.js";
import { GenresService } from "./genres.service.js";
import { MusicStatsService } from "./music-stats.service.js";
import { MusicRepository } from "./music.repository.js";
import { MusicService } from "./music.service.js";

const musicRepo = {
	findAll: vi.fn(),
	findById: vi.fn(),
	create: vi.fn(),
	update: vi.fn(),
	delete: vi.fn(),
	searchAlbums: vi.fn(),
	findAlbum: vi.fn(),
	updateAlbum: vi.fn(),
	countEntities: vi.fn(),
	genreExists: vi.fn(),
};
const genresRepo = {
	findAll: vi.fn(),
	findById: vi.fn(),
	findByName: vi.fn(),
	hasChildren: vi.fn(),
	create: vi.fn(),
	update: vi.fn(),
	delete: vi.fn(),
};

let music: MusicService;
let stats: MusicStatsService;
let genres: GenresService;

beforeEach(async () => {
	vi.resetAllMocks();
	musicRepo.findAll.mockResolvedValue([]);
	genresRepo.findAll.mockResolvedValue([]);
	const ref = await Test.createTestingModule({
		providers: [
			MusicService,
			MusicStatsService,
			GenresService,
			{ provide: MusicRepository, useValue: musicRepo },
			{ provide: GenresRepository, useValue: genresRepo },
		],
	}).compile();
	music = ref.get(MusicService);
	stats = ref.get(MusicStatsService);
	genres = ref.get(GenresService);
});

describe("GenresService", () => {
	const ROCK = { id: "g1", name: "Rock", parentId: null, albumsCount: 0 };

	it("list delegates to findAll", () => {
		genres.list();
		expect(genresRepo.findAll).toHaveBeenCalled();
	});

	it("create a genre without parent, or under a parent genre", async () => {
		await genres.create({ name: "Jazz", parentId: null });
		expect(genresRepo.create).toHaveBeenCalledWith({ name: "Jazz", parentId: null });

		genresRepo.findById.mockResolvedValue(ROCK);
		await genres.create({ name: "Grunge", parentId: "g1" });
		expect(genresRepo.create).toHaveBeenCalledWith({ name: "Grunge", parentId: "g1" });
	});

	it("refuses a name already taken (case ignored, the genre itself excepted)", async () => {
		genresRepo.findByName.mockResolvedValue({ id: "g2" });
		await expect(genres.create({ name: "rock", parentId: null })).rejects.toMatchObject({
			code: "genre.name_taken",
		});
		genresRepo.findById.mockResolvedValue(ROCK);
		await expect(genres.update("g1", { name: "rock", parentId: null })).rejects.toMatchObject({
			code: "genre.name_taken",
		});
		expect(genresRepo.findByName).toHaveBeenLastCalledWith("rock", "g1");
		expect(genresRepo.create).not.toHaveBeenCalled();
	});

	it("refuses an unknown parent, a genre as its own parent and a third level", async () => {
		await expect(genres.create({ name: "Grunge", parentId: "g9" })).rejects.toMatchObject({
			code: "invalid_reference",
			params: { resource: "genre" },
		});

		genresRepo.findById.mockResolvedValue(ROCK);
		await expect(genres.update("g1", { name: "Rock", parentId: "g1" })).rejects.toMatchObject({ code: "cycle" });

		// under a genre that has a parent
		genresRepo.findById.mockResolvedValue({ ...ROCK, id: "g2", parentId: "g3" });
		await expect(genres.create({ name: "Grunge", parentId: "g2" })).rejects.toMatchObject({
			code: "genre.nested",
		});

		// a parent genre (it has children) given a parent
		genresRepo.findById.mockResolvedValue(ROCK);
		genresRepo.hasChildren.mockResolvedValue(true);
		await expect(genres.update("g2", { name: "Metal", parentId: "g1" })).rejects.toMatchObject({
			code: "genre.nested",
		});
		expect(genresRepo.create).not.toHaveBeenCalled();
		expect(genresRepo.update).not.toHaveBeenCalled();
	});

	it("update rejects an unknown genre", async () => {
		await expect(genres.update("g1", { name: "Rock", parentId: null })).rejects.toBeInstanceOf(NotFoundError);
	});

	it("delete refuses a genre albums are classified in, deletes another one", async () => {
		genresRepo.findById.mockResolvedValue({ ...ROCK, albumsCount: 3 });
		await expect(genres.delete("g1")).rejects.toMatchObject({
			code: "has_dependents",
			params: { resource: "genre", dependent: "albums", count: 3 },
		});
		expect(genresRepo.delete).not.toHaveBeenCalled();

		genresRepo.findById.mockResolvedValue(ROCK);
		genresRepo.delete.mockResolvedValue(true);
		await genres.delete("g1");
		expect(genresRepo.delete).toHaveBeenCalledWith("g1");
	});
});

describe("MusicService", () => {
	const LISTENING = { date: "2024-06-01", duration: null, contextTags: [] };
	const ALBUM = {
		title: "X",
		releaseDate: null,
		duration: 40,
		genreId: "g1",
		compilation: false,
		artists: [{ entityId: "e1", creditedAs: null }],
	};

	it("list / searchAlbums delegate to the repository", () => {
		music.list({ from: "2024-01-01", to: "2024-12-31" });
		music.searchAlbums("rush");
		expect(musicRepo.findAll).toHaveBeenCalledWith({ from: "2024-01-01", to: "2024-12-31" });
		expect(musicRepo.searchAlbums).toHaveBeenCalledWith("rush");
	});

	it("get rejects with NotFoundError for an unknown listening", async () => {
		musicRepo.findById.mockResolvedValue(undefined);
		await expect(music.get("l1")).rejects.toBeInstanceOf(NotFoundError);
		expect(musicRepo.findById).toHaveBeenCalledWith("l1");
	});

	it("create a listening of an album already listened to", async () => {
		musicRepo.create.mockResolvedValue({ id: "l1" });
		await music.create({ ...LISTENING, albumId: "a1" });
		expect(musicRepo.create).toHaveBeenCalledWith(LISTENING, { albumId: "a1" });
		expect(musicRepo.countEntities).not.toHaveBeenCalled();
	});

	it("create rejects an unknown album", async () => {
		musicRepo.create.mockResolvedValue(undefined);
		await expect(music.create({ ...LISTENING, albumId: "a1" })).rejects.toBeInstanceOf(BadRequestError);
	});

	it("create a listening of a new album, its artists and genre existing", async () => {
		musicRepo.countEntities.mockResolvedValue(1);
		musicRepo.genreExists.mockResolvedValue(true);
		musicRepo.create.mockResolvedValue({ id: "l1" });
		await music.create({ ...LISTENING, album: ALBUM });
		expect(musicRepo.countEntities).toHaveBeenCalledWith(["e1"]);
		expect(musicRepo.create).toHaveBeenCalledWith(LISTENING, { album: ALBUM });
	});

	it("create / updateAlbum reject an unknown artist entity", async () => {
		musicRepo.countEntities.mockResolvedValue(0);
		await expect(music.create({ ...LISTENING, album: ALBUM })).rejects.toBeInstanceOf(BadRequestError);
		await expect(music.updateAlbum("a1", ALBUM)).rejects.toBeInstanceOf(BadRequestError);
		expect(musicRepo.create).not.toHaveBeenCalled();
		expect(musicRepo.updateAlbum).not.toHaveBeenCalled();
	});

	it("create / updateAlbum reject an unknown genre", async () => {
		musicRepo.countEntities.mockResolvedValue(1);
		musicRepo.genreExists.mockResolvedValue(false);
		await expect(music.create({ ...LISTENING, album: ALBUM })).rejects.toMatchObject({
			code: "invalid_reference",
			params: { resource: "genre" },
		});
		await expect(music.updateAlbum("a1", ALBUM)).rejects.toBeInstanceOf(BadRequestError);
		expect(musicRepo.updateAlbum).not.toHaveBeenCalled();
	});

	it("update / getAlbum / updateAlbum reject with NotFoundError for an unknown id", async () => {
		musicRepo.countEntities.mockResolvedValue(1);
		musicRepo.genreExists.mockResolvedValue(true);
		await expect(music.update("l1", LISTENING)).rejects.toBeInstanceOf(NotFoundError);
		await expect(music.getAlbum("a1")).rejects.toBeInstanceOf(NotFoundError);
		await expect(music.updateAlbum("a1", ALBUM)).rejects.toBeInstanceOf(NotFoundError);
		expect(musicRepo.update).toHaveBeenCalledWith("l1", LISTENING);
		expect(musicRepo.updateAlbum).toHaveBeenCalledWith("a1", ALBUM);
	});

	it("delete forwards the id, NotFoundError for an unknown one", async () => {
		musicRepo.delete.mockResolvedValue(true);
		await music.delete("l1");
		expect(musicRepo.delete).toHaveBeenCalledWith("l1");
		musicRepo.delete.mockResolvedValue(false);
		await expect(music.delete("l1")).rejects.toBeInstanceOf(NotFoundError);
	});
});

// A listening as the repository reads it: its album's artists are entities
function listening({
	date,
	duration = null,
	albumDuration,
	genre,
	artists,
	releaseDate = null,
	compilation = false,
}: {
	date: string;
	duration?: number | null;
	albumDuration: number;
	genre: string;
	artists: Array<[entityId: string, name: string, creditedAs?: string, picture?: string]>;
	releaseDate?: string | null;
	compilation?: boolean;
}) {
	return {
		date,
		duration,
		album: {
			duration: albumDuration,
			// the genre the stats count it in (its genre's parent, else its genre)
			genreGroup: genre,
			releaseDate,
			compilation,
			artists: artists.map(([entityId, name, creditedAs, picture]) => ({
				entityId,
				name,
				creditedAs: creditedAs ?? null,
				picture: picture ?? null,
			})),
		},
	};
}

describe("MusicStatsService.report", () => {
	const from = "2020-01-01";
	const to = "2020-01-05"; // entirely in the past -> periodDaysCount is deterministic (5)

	it("returns an empty report when there are no listenings", async () => {
		expect(await stats.report({ from, to })).toEqual({
			hasData: false,
			stats: {
				averageDurationByDay: 0,
				totalDuration: 0,
				artistsCount: 0,
				albumsCount: 0,
				uniqueDaysCount: 0,
				periodDaysCount: 5,
			},
			artists: [],
			genres: [],
			months: [{ month: "2020-01", duration: 0 }],
			releaseYears: [],
		});
	});

	it("aggregates duration by artist entity and by genre group, a partial listening by its own duration", async () => {
		musicRepo.findAll.mockResolvedValue([
			listening({
				date: "2020-01-02",
				albumDuration: 30,
				genre: "Rock",
				artists: [["e1", "Rush", undefined, "/entities/e1/portrait"]],
				releaseDate: "1981-02-12",
			}),
			// the same entity credited under another name; a partial listening (20 of 45 min)
			listening({
				date: "2020-01-03",
				duration: 20,
				albumDuration: 45,
				genre: "Rock",
				artists: [
					["e1", "Rush", "RUSH", "/entities/e1/portrait"],
					["e2", "Tool"],
				],
			}),
		]);

		expect(await stats.report({ from, to })).toEqual({
			hasData: true,
			stats: {
				averageDurationByDay: 10,
				totalDuration: 50,
				artistsCount: 2,
				albumsCount: 2,
				uniqueDaysCount: 2,
				periodDaysCount: 5,
			},
			artists: [
				{ name: "Rush", duration: 50, picture: "/entities/e1/portrait" },
				{ name: "Tool", duration: 20, picture: null },
			],
			months: [{ month: "2020-01", duration: 50 }],
			// sorted by year, the albums without a release date last
			releaseYears: [
				{ year: "1981", duration: 30 },
				{ year: null, duration: 20 },
			],
			genres: [
				{
					name: "Rock",
					duration: 50,
					artists: [
						{ name: "Rush", duration: 50 },
						{ name: "Tool", duration: 20 },
					],
				},
			],
		});
	});
});

describe("MusicStatsService.report on compilations", () => {
	it("leaves a compilation's artists out of the artist ranking, not out of its genre", async () => {
		musicRepo.findAll.mockResolvedValue([
			listening({ date: "2020-01-02", albumDuration: 30, genre: "pop", artists: [["e1", "Abba"]] }),
			listening({
				date: "2020-01-03",
				albumDuration: 60,
				genre: "pop",
				artists: [["e2", "Now!"]],
				compilation: true,
			}),
		]);

		const report = await stats.report({ from: "2020-01-01", to: "2020-01-05" });

		expect(report.artists).toEqual([{ name: "Abba", duration: 30, picture: null }]);
		expect(report.stats.artistsCount).toBe(1);
		expect(report.genres).toEqual([
			{
				name: "pop",
				duration: 90,
				artists: [
					{ name: "Now!", duration: 60 },
					{ name: "Abba", duration: 30 },
				],
			},
		]);
	});
});

describe("MusicStatsService.stats", () => {
	it("groups by month, genre group and release year", async () => {
		musicRepo.findAll.mockResolvedValue([
			listening({
				date: "2020-01-02",
				albumDuration: 30,
				genre: "Rock",
				artists: [["e1", "Rush"]],
				releaseDate: "1981-02-12",
			}),
			listening({ date: "2020-02-03", albumDuration: 20, genre: "bebop", artists: [["e2", "Monk"]] }),
		]);

		const result = await stats.stats({ from: "2020-01-01", to: "2020-02-29" });

		expect(result.monthsDistribution.map(({ key, duration }) => [key, duration])).toEqual([
			["2020-01", 30],
			["2020-02", 20],
		]);
		expect(result.genresDistribution.map(({ name, duration }) => [name, duration])).toEqual([
			["Rock", 30],
			["bebop", 20], // a genre without parent: itself
		]);
		expect(result.releaseYearsDistribution.map(({ key }) => key)).toEqual(["1981", "XXXX"]);
		expect(result).toMatchObject({ totalDuration: 50, nbListenings: 2, nbDays: 60, inProgress: false });
	});
});
