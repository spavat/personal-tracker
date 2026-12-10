import { Injectable, Logger } from "@nestjs/common";
import { type GetReportResponse, listeningDuration, type StatsResponse } from "@personal-tracker/shared/music";

import { getMonthsBetween } from "../common/date.utils.js";
import { getDaysBetween, getDaysForAverageCount, sortByDuration, sortByKey, StatsDuration } from "./music.entity.js";
import { MusicRepository } from "./music.repository.js";

interface ArtistItem {
	name: string;
	duration: number;
}
interface ReportArtistItem extends ArtistItem {
	picture: string | null;
}
interface GenreItem {
	name: string;
	duration: number;
	artists: Record<string, ArtistItem>;
}

@Injectable()
export class MusicStatsService {
	private readonly logger = new Logger(MusicStatsService.name);
	constructor(private readonly musicRepo: MusicRepository) {}

	async stats({ from, to }: { from: string; to: string }): Promise<StatsResponse> {
		this.logger.log("stats");
		const today = Temporal.Now.plainDateISO().toString();

		// Data queries
		const listeningsData = await this.musicRepo.findAll({ from, to });

		// Pre-process (Initialisation)
		const monthsDistribution: Record<string, StatsDuration> = {};
		for (const monthValue of getMonthsBetween({ from, to })) {
			monthsDistribution[monthValue] = { key: monthValue, name: monthValue, duration: 0, details: {} };
		}
		const genresDistribution: Record<string, StatsDuration> = {};
		const releaseYearsDistribution: Record<string, StatsDuration> = {};
		const stats = {
			totalDuration: 0,
			nbListenings: 0,
			nbDays: getDaysBetween(from, today < to ? today : to),
			averageDurationPerDay: 0,
			inProgress: today < to,
		};

		// Process listenings
		for (const item of listeningsData) {
			const duration = listeningDuration(item);
			// Month distribution
			const monthKey = item.date.substring(0, 7);
			monthsDistribution[monthKey].duration += duration;

			// Genres
			// a genre counts under its parent
			const genre = item.album.genreGroup;
			if (!genresDistribution[genre]) {
				genresDistribution[genre] = { name: genre, key: genre, duration: 0, details: {} };
			}
			genresDistribution[genre].duration += duration;
			// an artist is an entity, whatever the name printed on the album
			for (const artist of item.album.artists) {
				const artistKey = artist.entityId;
				if (!genresDistribution[genre].details[artistKey]) {
					genresDistribution[genre].details[artistKey] = {
						key: artistKey,
						name: artist.name,
						duration: 0,
						count: 0,
					};
				}
				genresDistribution[genre].details[artistKey].duration += duration;
				genresDistribution[genre].details[artistKey].count += 1;
			}

			// Release Year
			const yearKey = item.album.releaseDate?.substring(0, 4) || "XXXX";
			if (!releaseYearsDistribution[yearKey]) {
				releaseYearsDistribution[yearKey] = { name: yearKey, key: yearKey, duration: 0, details: {} };
			}
			releaseYearsDistribution[yearKey].duration += duration;

			// Stats
			stats.totalDuration += duration;
			stats.nbListenings += 1;
		}

		// Post-process
		stats.averageDurationPerDay = Math.round(stats.totalDuration / stats.nbDays);

		return {
			monthsDistribution: Object.values(monthsDistribution)
				.map((item) => ({ ...item, details: [] }))
				.toSorted(sortByKey),
			genresDistribution: Object.values(genresDistribution)
				.map((genreItem) => ({
					...genreItem,
					details: Object.values(genreItem.details).toSorted(sortByDuration),
				}))
				.toSorted(sortByDuration),
			releaseYearsDistribution: Object.values(releaseYearsDistribution)
				.map((item) => ({ ...item, details: [] }))
				.toSorted(sortByKey),
			...stats,
		};
	}

	async fortnightStats() {
		this.logger.log("fortnightStats");
		const today = Temporal.Now.plainDateISO();
		const from = today.subtract({ days: 13 });
		const to = today;

		const listeningsData = await this.musicRepo.findAll({ from: from.toString(), to: to.toString() });

		const dayDistribution: Record<string, number> = {};
		for (let date = from; Temporal.PlainDate.compare(date, to) <= 0; date = date.add({ days: 1 })) {
			dayDistribution[date.toString()] = 0;
		}

		for (const listening of listeningsData) {
			if (typeof dayDistribution[listening.date] === "undefined") {
				this.logger.error(`Ignoring listening ${listening.date}, period ${from} - ${to}`);
				continue;
			}
			dayDistribution[listening.date] += listeningDuration(listening);
		}

		return Object.entries(dayDistribution)
			.map(([date, duration]) => ({ date, duration }))
			.toSorted((a, b) => a.date.localeCompare(b.date));
	}

	async report({ from, to }: { from: string; to: string }): Promise<GetReportResponse> {
		this.logger.log("report");
		const listenings = await this.musicRepo.findAll({ from, to });

		const allDates = new Set<string>();
		const genresDistribution: Record<string, GenreItem> = {};
		const artistDistribution: Record<string, ReportArtistItem> = {};
		const monthDistribution: Record<string, number> = {};
		for (const month of getMonthsBetween({ from, to })) {
			monthDistribution[month] = 0;
		}
		// "" for the albums without a release date
		const releaseYearDistribution: Record<string, number> = {};
		let totalListenings = 0;
		let totalDuration = 0;
		const daysCount = getDaysForAverageCount(from, to);
		for (const listening of listenings) {
			const duration = listeningDuration(listening);
			totalListenings += 1;
			totalDuration += duration;
			allDates.add(listening.date);
			monthDistribution[listening.date.substring(0, 7)] += duration;
			const yearKey = listening.album.releaseDate?.substring(0, 4) ?? "";
			releaseYearDistribution[yearKey] = (releaseYearDistribution[yearKey] ?? 0) + duration;

			// Genre
			// a genre counts under its parent
			const genre = listening.album.genreGroup;
			const genreKey = genre.toLocaleLowerCase();
			if (!genresDistribution[genreKey]) {
				genresDistribution[genreKey] = { name: genre, duration: 0, artists: {} };
			}
			genresDistribution[genreKey].duration += duration;

			// an artist is an entity, whatever the name printed on the album
			for (const artist of listening.album.artists) {
				const artistKey = artist.entityId;
				if (!listening.album.compilation) {
					// Artist
					if (!artistDistribution[artistKey]) {
						artistDistribution[artistKey] = { name: artist.name, duration: 0, picture: artist.picture };
					}
					artistDistribution[artistKey].duration += duration;
				}

				// Genre -> Artist
				if (!genresDistribution[genreKey].artists[artistKey]) {
					genresDistribution[genreKey].artists[artistKey] = { name: artist.name, duration: 0 };
				}
				genresDistribution[genreKey].artists[artistKey].duration += duration;
			}
		}

		return {
			hasData: listenings.length > 0,
			stats: {
				averageDurationByDay: Math.round(totalDuration / daysCount),
				totalDuration,
				artistsCount: Object.keys(artistDistribution).length,
				albumsCount: totalListenings,
				uniqueDaysCount: allDates.size,
				periodDaysCount: daysCount,
			},
			artists: Object.values(artistDistribution).toSorted(sortByDuration).slice(0, 15),
			months: Object.entries(monthDistribution)
				.map(([month, duration]) => ({ month, duration }))
				.toSorted((a, b) => a.month.localeCompare(b.month)),
			// "" sorts first: put last, as null
			releaseYears: Object.entries(releaseYearDistribution)
				.toSorted(([a], [b]) => (!a ? 1 : !b ? -1 : a.localeCompare(b)))
				.map(([year, duration]) => ({ year: year || null, duration })),
			genres: Object.values(genresDistribution)
				.map(({ name, duration, artists }) => ({
					name,
					duration,
					artists: Object.values(artists)
						.map(({ name, duration }) => ({ name, duration }))
						.toSorted(sortByDuration)
						.slice(0, 5),
				}))
				.toSorted(sortByDuration)
				.slice(0, 10),
		};
	}
}
