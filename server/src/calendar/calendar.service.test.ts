import { describe, expect, it, vi } from "vitest";

import type { BookRepository } from "../book/book.repository.js";
import type { BroadcastRepository } from "../broadcast/broadcast.repository.js";
import type { ComicRepository } from "../comic/comic.repository.js";
import type { GameRepository } from "../game/game.repository.js";
import type { MusicRepository } from "../music/music.repository.js";
import type { PerformancesRepository } from "../show/performances/performances.repository.js";

import { CalendarService } from "./calendar.service.js";

function fakes() {
	const music = { findAll: vi.fn().mockResolvedValue([]) };
	const broadcast = { findEpisodesInRange: vi.fn().mockResolvedValue([]) };
	const book = { findAll: vi.fn().mockResolvedValue([]) };
	const comic = { findAll: vi.fn().mockResolvedValue([]) };
	const performance = { findAll: vi.fn().mockResolvedValue([]) };
	const game = { findPlaysInRange: vi.fn().mockResolvedValue([]) };
	return { music, broadcast, book, comic, performance, game };
}

function build(f: ReturnType<typeof fakes>) {
	return new CalendarService(
		f.music as unknown as MusicRepository,
		f.broadcast as unknown as BroadcastRepository,
		f.book as unknown as BookRepository,
		f.comic as unknown as ComicRepository,
		f.performance as unknown as PerformancesRepository,
		f.game as unknown as GameRepository,
	);
}

describe("CalendarService.period", () => {
	it("returns an empty list when every source is empty", async () => {
		const f = fakes();
		expect(await build(f).period({ from: "2024-05-01", to: "2024-05-31" })).toEqual([]);
		expect(f.music.findAll).toHaveBeenCalledWith({ from: "2024-05-01", to: "2024-05-31" });
		expect(f.performance.findAll).toHaveBeenCalledWith({ from: "2024-05-01", to: "2024-05-31" });
	});

	it("folds music duration and game plays into one per-date entry", async () => {
		const f = fakes();
		// a partial listening: its own duration, not the album's
		f.music.findAll.mockResolvedValue([{ date: "2024-05-01", duration: 30, album: { duration: 45 } }]);
		f.game.findPlaysInRange.mockResolvedValue([{ id: "g1", plays: [{ date: "2024-05-01", duration: 60 }] }]);

		expect(await build(f).period({ from: "2024-05-01", to: "2024-05-31" })).toEqual([
			{ date: "2024-05-01", music: { duration: 30 }, game: { games: 1, duration: 60 } },
		]);
	});
});

describe("CalendarService.daily", () => {
	it("returns an empty object when every source is empty", async () => {
		const f = fakes();
		const service = new CalendarService(
			f.music as unknown as MusicRepository,
			f.broadcast as unknown as BroadcastRepository,
			f.book as unknown as BookRepository,
			f.comic as unknown as ComicRepository,
			f.performance as unknown as PerformancesRepository,
			f.game as unknown as GameRepository,
		);
		expect(await service.daily("2024-05-01")).toEqual({});
	});
});

describe("CalendarService comic", () => {
	const reading = (id: string, unit: string, date = "2024-05-01") => ({
		id,
		editionId: "e1",
		unit,
		number: id,
		title: null,
		date,
		tags: [],
		created: `${date}T10:00:00`,
	});
	const works = [
		{
			id: "w1",
			title: "One Piece",
			kind: "manga",
			readings: [reading("1101", "chapter"), reading("1102", "chapter")],
		},
		{
			id: "w2",
			title: "Supergirl",
			kind: "comic",
			readings: [reading("1", "issue"), reading("2", "volume", "2024-05-02")],
		},
	];

	it("counts the works and the readings of each unit per date", async () => {
		const f = fakes();
		f.comic.findAll.mockResolvedValue(works);

		expect(await build(f).period({ from: "2024-05-01", to: "2024-05-31" })).toEqual([
			{ date: "2024-05-01", comic: { works: 2, volumes: 0, chapters: 2, issues: 1, episodes: 0 } },
			{ date: "2024-05-02", comic: { works: 1, volumes: 1, chapters: 0, issues: 0, episodes: 0 } },
		]);
		expect(f.comic.findAll).toHaveBeenCalledWith({ from: "2024-05-01", to: "2024-05-31", withReadings: true });
	});

	it("lists the day's readings of each work", async () => {
		const f = fakes();
		f.comic.findAll.mockResolvedValue([works[0]]);

		expect(await build(f).daily("2024-05-01")).toEqual({
			comic: [
				{
					id: "w1",
					name: "One Piece",
					kind: "manga",
					readings: [
						{ id: "1101", number: "1101", unit: "chapter", created: "2024-05-01T10:00:00" },
						{ id: "1102", number: "1102", unit: "chapter", created: "2024-05-01T10:00:00" },
					],
				},
			],
		});
	});
});
