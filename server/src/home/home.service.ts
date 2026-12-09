import type { BookOverview } from "@personal-tracker/shared/book";
import type { Program } from "@personal-tracker/shared/broadcast";
import type { GameWithOverview } from "@personal-tracker/shared/game";

import { Injectable, Logger } from "@nestjs/common";
import { artistName } from "@personal-tracker/shared/music";

import { BookRepository } from "../book/book.repository.js";
import { BroadcastImagesStorage } from "../broadcast/broadcast-images.storage.js";
import { BroadcastRepository } from "../broadcast/broadcast.repository.js";
import { ComicRepository } from "../comic/comic.repository.js";
import { GameImagesStorage } from "../game/game-images.storage.js";
import { GameRepository } from "../game/game.repository.js";
import { MusicRepository } from "../music/music.repository.js";
import { toPerformanceView } from "../show/performances/performance.entity.js";
import { PerformancesRepository } from "../show/performances/performances.repository.js";

const LATEST_GAMES = 3;
const LATEST_SHOWS = 6;
const LATEST_LISTENINGS = 10;
const LATEST_EPISODES = 6;
const LATEST_COMICS = 6;
const LATEST_BOOKS = 6;

// The latest of each domain, for the home page
@Injectable()
export class HomeService {
	private readonly logger = new Logger(HomeService.name);

	constructor(
		private readonly gameRepo: GameRepository,
		private readonly gameImages: GameImagesStorage,
		private readonly performanceRepo: PerformancesRepository,
		private readonly musicRepo: MusicRepository,
		private readonly broadcastRepo: BroadcastRepository,
		private readonly broadcastImages: BroadcastImagesStorage,
		private readonly comicRepo: ComicRepository,
		private readonly bookRepo: BookRepository,
	) {}

	async latest() {
		this.logger.log("latest");
		const today = Temporal.Now.plainDateISO().toString();
		const [games, performances, listenings, programs, comics, books] = await Promise.all([
			this.gameRepo.findAll({
				search: "",
				sortField: "latestRealPlayDate",
				sortDirection: "desc",
				limit: LATEST_GAMES,
				withPlays: true,
			}),
			this.performanceRepo.findAllWithDetails({
				to: today,
				sortDirection: "desc",
				excludeCanceled: true,
				limit: LATEST_SHOWS,
			}),
			this.musicRepo.findAll({ limit: LATEST_LISTENINGS }),
			this.broadcastRepo.findLatestEpisodes(LATEST_EPISODES),
			this.comicRepo.findAll({
				withReadings: true,
				sortField: "lastReadingDate",
				sortDirection: "desc",
				limit: LATEST_COMICS,
			}),
			this.bookRepo.findAll({
				withReadingsDetails: false,
				sortField: "lastReadDate",
				sortDirection: "desc",
				limit: LATEST_BOOKS,
			}),
		]);

		return {
			// the ones never played / read sort last: only there when fewer than the limit were
			game: (games ?? [])
				.filter((game) => game.latestRealPlayDate)
				.map((game) => this.gameImages.resolveImages(game as GameWithOverview)),
			show: performances.map(toPerformanceView),
			music: (listenings ?? []).map((listening) => ({
				id: listening.id,
				artist: listening.album.artists.map(artistName),
				album: listening.album.title,
				date: listening.date,
			})),
			broadcast: (programs ?? []).map((program) => this.broadcastImages.resolveImages(program as Program)),
			comic: comics.filter((work) => work.lastReadingDate),
			book: (books ?? []).filter((book) => book.lastReadDate) as BookOverview[],
		};
	}
}
