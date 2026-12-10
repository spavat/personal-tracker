import type { Game, GamePlay, GameReportResponse, GameTaxonomyResponse } from "@personal-tracker/shared/game";

import { randomUUID } from "node:crypto";

export function buildPlay(input: Partial<GamePlay>): GamePlay {
	return {
		...input,
		id: randomUUID(),
		created: Temporal.Now.plainDateTimeISO().toString(),
	} as GamePlay;
}

// The store ids actually filled: an empty one is no id
export function cleanStoreIds(storeIds: Game["storeIds"]): NonNullable<Game["storeIds"]> {
	return Object.fromEntries(Object.entries(storeIds ?? {}).filter(([, id]) => id));
}

// A play saved by hand is a manual play: an auto (synced) play the user edits stops being replaced by the sync
export function toManualPlay<T extends { auto?: boolean }>(play: T): T {
	return play.auto ? { ...play, auto: false } : play;
}

export function sortPlaysDesc(a: GamePlay, b: GamePlay) {
	if (b.date === a.date) {
		return (b.created ?? "").localeCompare(a.created ?? "");
	}
	return b.date.localeCompare(a.date);
}

// The values the games use: each genre with the subgenres used under it, sorted
export function toTaxonomy(games: Array<{ genre: string | null; subgenres: string[] }>): GameTaxonomyResponse {
	const byGenre = new Map<string, Set<string>>();
	for (const { genre, subgenres } of games) {
		if (genre) {
			const known = byGenre.get(genre) ?? new Set();
			subgenres.forEach((subgenre) => known.add(subgenre));
			byGenre.set(genre, known);
		}
	}
	const sorted = (values: Iterable<string>) => [...values].toSorted((a, b) => a.localeCompare(b));
	return { genres: sorted(byGenre.keys()).map((genre) => ({ genre, subgenres: sorted(byGenre.get(genre)!) })) };
}

// A period's report from its games and their plays in the period (catch-ups already left out)
export function toReport(
	games: Array<
		Pick<Game, "id" | "name" | "header" | "genre"> & {
			plays: Array<Pick<GamePlay, "date" | "duration" | "origin">>;
		}
	>,
): GameReportResponse {
	const byPlatform = new Map<string, number>();
	const byGenre = new Map<string, number>();
	const byMonth = Array.from({ length: 12 }, () => 0);
	const days = new Set<string>();
	let minutes = 0;
	const byGame = games.map((game) => {
		let gameMinutes = 0;
		for (const { date, duration = 0, origin } of game.plays) {
			gameMinutes += duration;
			days.add(date);
			byMonth[Number(date.slice(5, 7)) - 1] += duration;
			byPlatform.set(origin ?? "", (byPlatform.get(origin ?? "") ?? 0) + duration);
		}
		minutes += gameMinutes;
		byGenre.set(game.genre ?? "", (byGenre.get(game.genre ?? "") ?? 0) + gameMinutes);
		return { id: game.id, name: game.name, header: game.header ?? null, minutes: gameMinutes };
	});

	// the values with some time only, the most first
	const toShares = (times: Map<string, number>) =>
		[...times]
			.filter(([, time]) => time > 0)
			.map(([name, time]) => ({ name, minutes: time, percent: Math.round((time / minutes) * 100) }))
			.toSorted((a, b) => b.minutes - a.minutes || a.name.localeCompare(b.name));
	return {
		summary: { minutes, games: games.length, days: days.size },
		platformDistribution: toShares(byPlatform),
		genreDistribution: toShares(byGenre),
		monthDistribution: byMonth.map((time, index) => ({ month: index + 1, minutes: time })),
		games: byGame.toSorted((a, b) => b.minutes - a.minutes || a.name.localeCompare(b.name)),
	};
}
