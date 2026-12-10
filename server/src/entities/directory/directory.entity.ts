import type { EntityDirectoryItem } from "@personal-tracker/shared/entity";

import type { EntityFields } from "../entities.repository.js";

import { toEntityView } from "../entity.entity.js";

// The ids of the works an entity is credited on in one role
type RoleIds<R extends string> = { entityId: string | null; role: R; ids: string[] };

const BOOK_ROLES = ["author", "illustrator", "preface", "translator", "publisher"] as const;
const COMIC_ROLES = ["author", "writer", "artist", "colorist", "translator", "publisher"] as const;
const PROGRAM_ROLES = ["host", "producer", "network"] as const;
const EPISODE_ROLES = ["host", "guest", "interviewee"] as const;
const GAME_ROLES = ["developer", "publisher", "music", "writer", "director"] as const;

// Per entity: its distinct works over all its roles (`total`), and its works in each role (0 without it)
export function countByRole<R extends string>(rows: RoleIds<R>[], roles: readonly R[]) {
	const byEntity = new Map<string, { all: Set<string>; roles: Map<R, number> }>();
	for (const { entityId, role, ids } of rows) {
		if (!entityId) continue;
		const entry = byEntity.get(entityId) ?? { all: new Set<string>(), roles: new Map<R, number>() };
		ids.forEach((id) => entry.all.add(id));
		entry.roles.set(role, (entry.roles.get(role) ?? 0) + ids.length);
		byEntity.set(entityId, entry);
	}
	return new Map(
		[...byEntity].map(([entityId, entry]) => [
			entityId,
			{
				total: entry.all.size,
				...(Object.fromEntries(roles.map((role) => [role, entry.roles.get(role) ?? 0])) as Record<R, number>),
			},
		]),
	);
}

// as each module reads them
export type Credits = {
	show: Map<string, { spectacles: number; performances: number }>;
	books: RoleIds<(typeof BOOK_ROLES)[number]>[];
	comics: RoleIds<(typeof COMIC_ROLES)[number]>[];
	programs: RoleIds<(typeof PROGRAM_ROLES)[number]>[];
	episodes: RoleIds<(typeof EPISODE_ROLES)[number]>[];
	// the albums of each artist (no role)
	albums: Array<{ entityId: string; ids: string[] }>;
	games: RoleIds<(typeof GAME_ROLES)[number]>[];
};

// The entities (in their order) with their credits counted module by module and role by role
export function toDirectoryItems(entities: EntityFields[], credits: Credits): EntityDirectoryItem[] {
	const books = countByRole(credits.books, BOOK_ROLES);
	const comics = countByRole(credits.comics, COMIC_ROLES);
	const programs = countByRole(credits.programs, PROGRAM_ROLES);
	const episodes = countByRole(credits.episodes, EPISODE_ROLES);
	const games = countByRole(credits.games, GAME_ROLES);
	const albums = new Map(credits.albums.map(({ entityId, ids }) => [entityId, new Set(ids).size]));
	const none = <R extends string>(roles: readonly R[]) =>
		({ total: 0, ...Object.fromEntries(roles.map((role) => [role, 0])) }) as { total: number } & Record<R, number>;
	return entities.map((entity) => {
		const { total: nbBooks, ...bookRoles } = books.get(entity.id) ?? none(BOOK_ROLES);
		const { total: nbWorks, ...comicRoles } = comics.get(entity.id) ?? none(COMIC_ROLES);
		const { total: nbPrograms, ...programRoles } = programs.get(entity.id) ?? none(PROGRAM_ROLES);
		const { total: nbEpisodes, ...episodeRoles } = episodes.get(entity.id) ?? none(EPISODE_ROLES);
		const { total: nbGames, ...gameRoles } = games.get(entity.id) ?? none(GAME_ROLES);
		return {
			...toEntityView(entity),
			book: { books: nbBooks, ...bookRoles },
			comic: { works: nbWorks, ...comicRoles },
			show: credits.show.get(entity.id) ?? { spectacles: 0, performances: 0 },
			program: { programs: nbPrograms, ...programRoles },
			episode: { episodes: nbEpisodes, ...episodeRoles },
			music: { albums: albums.get(entity.id) ?? 0 },
			game: { games: nbGames, ...gameRoles },
		};
	});
}

// the sortable counts
const COUNTS: Record<string, (item: EntityDirectoryItem) => number> = {
	books: (item) => item.book.books,
	comics: (item) => item.comic.works,
	spectacles: (item) => item.show.spectacles,
	performances: (item) => item.show.performances,
	programs: (item) => item.program.programs,
	episodes: (item) => item.episode.episodes,
	albums: (item) => item.music.albums,
	games: (item) => item.game.games,
};

// Credited in at least one module (a visitor only sees these)
export function hasCredits(item: EntityDirectoryItem) {
	return Object.values(COUNTS).some((count) => count(item) > 0);
}

// The items come sorted by name (sort name first): a count sort keeps that order between equal counts, an unknown
// field sorts by name
export function sortDirectory(items: EntityDirectoryItem[], sortField: string, sortDirection: string) {
	const direction = sortDirection === "desc" ? -1 : 1;
	const count = COUNTS[sortField];
	if (!count) {
		return direction === 1 ? items : items.toReversed();
	}
	return items.toSorted((a, b) => direction * (count(a) - count(b)));
}
