// Mongo `music_listening` / `music_genre` documents -> the rows of the Postgres `music` schema (ticket 02 of
// .scratch/music-postgres). Pure: the script migrate-music.ts resolves the artists to entities and writes the rows.
import { randomUUID } from "node:crypto";

export interface MongoListening {
	id: string;
	listeningDate: string;
	artist: string[];
	album: string;
	releaseDate: string;
	duration: number;
	genre: string;
	contextTags?: string[];
	compilation?: boolean;
	created: string;
}
export interface MongoGenreGroup {
	id: string;
	name: string;
	genres: string[];
}

export interface GenreRow {
	id: string;
	name: string;
	parentId: string | null;
}
export interface AlbumRow {
	id: string;
	title: string;
	releaseDate: string | null;
	duration: number;
	genreId: string;
	compilation: boolean;
}
// an artist as written on the album: resolved to an entity by the script
export interface AlbumArtistRow {
	albumId: string;
	name: string;
	order: number;
}
export interface ListeningRow {
	id: string;
	albumId: string;
	date: string;
	duration: number | null;
	contextTags: string[];
	createdAt: string;
}

export interface MusicReport {
	// a genre in several groups: the group kept (the last one, as the former stats did)
	genreInSeveralGroups: Array<{ genre: string; groups: string[]; kept: string }>;
	// spellings of one genre (case only): the one kept
	mergedGenres: Array<{ spellings: string[]; kept: string }>;
	// spellings of one artist (case and accents): the one kept, the most used
	mergedArtists: Array<{ spellings: string[]; kept: string }>;
	// a listening shorter than its album by more than DURATION_TOLERANCE
	partialListenings: Array<{
		album: string;
		artists: string[];
		date: string;
		duration: number;
		albumDuration: number;
	}>;
	// an album whose listenings disagree: the most recent one's value is kept
	disagreements: Array<{
		album: string;
		artists: string[];
		field: "releaseDate" | "genre" | "compilation";
		values: string[];
		kept: string;
	}>;
}

// a listening within this many minutes of the album's duration is a whole listening (rounding)
export const DURATION_TOLERANCE = 2;

// Same key as the entity search: case and accents ignored ("Ace Of Base" = "Ace of Base")
export const nameKey = (name: string) =>
	name
		.normalize("NFD")
		.replace(/\p{Diacritic}/gu, "")
		.toLowerCase();

// Artists told apart although their names only differ by accents (decided 2026-12-09): Rose (chanson française) is not
// Rosé (K-Pop)
const DISTINCT_ARTISTS = new Set(["Rose", "Rosé"]);

// The key of an artist: its name, case and accents ignored, unless it is one of DISTINCT_ARTISTS
export const artistKey = (name: string) => (DISTINCT_ARTISTS.has(name) ? `=${name}` : nameKey(name));

// most recent first: by listening date, then by creation
const byMostRecent = (a: MongoListening, b: MongoListening) =>
	b.listeningDate.localeCompare(a.listeningDate) || b.created.localeCompare(a.created);

// The value written most often; on a tie, the first one met
function mostUsed(values: string[]) {
	const counts = new Map<string, number>();
	for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
	let best = values[0];
	for (const [value, count] of counts) if (count > counts.get(best)!) best = value;
	return best;
}

// The genre tree: each group a parent, its genres its children (the group's own name is the parent itself), every
// other genre used by a listening a genre without parent. Genres are matched case-insensitively.
function toGenres(groups: MongoGenreGroup[], listenings: MongoListening[], newId: () => string, report: MusicReport) {
	const key = (name: string) => name.toLowerCase();
	// spellings met, by key: the groups' names first (they are the names displayed), then the genres they list, then
	// the listenings'
	const spellings = new Map<string, string[]>();
	const meet = (name: string) => spellings.set(key(name), [...(spellings.get(key(name)) ?? []), name]);
	for (const group of groups) meet(group.name);
	for (const group of groups) for (const genre of group.genres) meet(genre);
	for (const listening of listenings) meet(listening.genre);

	const groupKeys = new Set(groups.map((group) => key(group.name)));
	const nameOf = (name: string) => {
		const all = spellings.get(key(name)) ?? [name];
		return groupKeys.has(key(name)) ? all[0] : mostUsed(all);
	};

	// genre key -> its group's key (the last group listing it wins, as mapSubGenres did)
	const parentOf = new Map<string, string>();
	const groupsOf = new Map<string, string[]>();
	for (const group of groups) {
		for (const genre of group.genres) {
			if (key(genre) === key(group.name)) continue;
			parentOf.set(key(genre), key(group.name));
			groupsOf.set(key(genre), [...(groupsOf.get(key(genre)) ?? []), group.name]);
		}
	}
	for (const [genre, inGroups] of groupsOf) {
		if (inGroups.length > 1) {
			report.genreInSeveralGroups.push({ genre: nameOf(genre), groups: inGroups, kept: inGroups.at(-1)! });
		}
	}

	const ids = new Map<string, string>();
	const rows: GenreRow[] = [];
	const add = (name: string, parentId: string | null) => {
		const id = newId();
		ids.set(key(name), id);
		rows.push({ id, name: nameOf(name), parentId });
	};
	for (const group of groups) add(group.name, null);
	for (const group of groups) {
		for (const genre of group.genres) {
			if (!ids.has(key(genre)) && parentOf.get(key(genre)) === key(group.name)) {
				add(genre, ids.get(key(group.name))!);
			}
		}
	}
	for (const listening of listenings) {
		if (!ids.has(key(listening.genre))) add(listening.genre, null);
	}

	for (const all of spellings.values()) {
		const distinct = [...new Set(all)];
		if (distinct.length > 1) report.mergedGenres.push({ spellings: distinct, kept: nameOf(distinct[0]) });
	}
	return { rows, idOf: (name: string) => ids.get(key(name))! };
}

export function toMusicRows(listenings: MongoListening[], groups: MongoGenreGroup[], newId: () => string = randomUUID) {
	const report: MusicReport = {
		genreInSeveralGroups: [],
		mergedGenres: [],
		mergedArtists: [],
		partialListenings: [],
		disagreements: [],
	};
	const genres = toGenres(groups, listenings, newId, report);

	// artist spellings, by key, counted on the listenings
	const artistSpellings = new Map<string, string[]>();
	for (const listening of listenings) {
		for (const name of listening.artist) {
			artistSpellings.set(artistKey(name), [...(artistSpellings.get(artistKey(name)) ?? []), name]);
		}
	}
	const artistName = new Map<string, string>();
	for (const [key, all] of artistSpellings) {
		artistName.set(key, mostUsed(all));
		const distinct = [...new Set(all)];
		if (distinct.length > 1) report.mergedArtists.push({ spellings: distinct, kept: mostUsed(all) });
	}

	// an album = its artists (case and accents ignored, in order) and its exact title
	const byAlbum = new Map<string, MongoListening[]>();
	for (const listening of listenings) {
		const key = [...listening.artist.map(artistKey), listening.album].join("\u0000");
		byAlbum.set(key, [...(byAlbum.get(key) ?? []), listening]);
	}

	const albums: AlbumRow[] = [];
	const artists: AlbumArtistRow[] = [];
	const rows: ListeningRow[] = [];
	for (const group of byAlbum.values()) {
		const sorted = group.toSorted(byMostRecent);
		const [latest] = sorted;
		const oldest = sorted.at(-1)!;
		const names = [...new Set(latest.artist.map(artistKey))].map((key) => artistName.get(key)!);
		const duration = Math.max(...group.map((listening) => listening.duration));
		const album: AlbumRow = {
			// the oldest listening's uuid: stable across runs
			id: oldest.id,
			title: latest.album,
			releaseDate: latest.releaseDate || null,
			duration,
			genreId: genres.idOf(latest.genre),
			compilation: latest.compilation ?? false,
		};
		albums.push(album);
		names.forEach((name, order) => artists.push({ albumId: album.id, name, order }));

		const disagree = (field: "releaseDate" | "genre" | "compilation", value: (l: MongoListening) => string) => {
			const values = [...new Set(sorted.map(value))];
			if (values.length > 1) {
				report.disagreements.push({ album: album.title, artists: names, field, values, kept: value(latest) });
			}
		};
		disagree("releaseDate", (listening) => listening.releaseDate);
		disagree("genre", (listening) => listening.genre);
		disagree("compilation", (listening) => String(listening.compilation ?? false));

		for (const listening of group) {
			const partial = duration - listening.duration > DURATION_TOLERANCE;
			if (partial) {
				report.partialListenings.push({
					album: album.title,
					artists: names,
					date: listening.listeningDate,
					duration: listening.duration,
					albumDuration: duration,
				});
			}
			rows.push({
				id: listening.id,
				albumId: album.id,
				date: listening.listeningDate,
				duration: partial ? listening.duration : null,
				contextTags: listening.contextTags ?? [],
				createdAt: listening.created,
			});
		}
	}

	return { genres: genres.rows, albums, artists, listenings: rows, report };
}
