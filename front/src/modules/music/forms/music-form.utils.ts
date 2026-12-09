import type { Entity, EntityKind } from "@personal-tracker/shared/entity";
import type {
	MusicAlbum,
	MusicGenre,
	MusicListening,
	SaveAlbumBody,
	SaveListeningBody,
} from "@personal-tracker/shared/music";

// An artist row of the album form: the entity picked, the kind a new one is created with, the name printed on the
// album when it differs, the name given by Navidrome while nothing is picked
export interface ArtistInput {
	entityId: string;
	kind: EntityKind;
	creditedAs: string;
	hint: string;
}

export interface AlbumInput {
	title: string;
	releaseDate: string;
	duration: number | null;
	genreId: string;
	// the genre name given by Navidrome while no genre is picked
	genreHint: string;
	compilation: boolean;
	artists: ArtistInput[];
}

export interface ListeningInput {
	date: string;
	// empty: the whole album
	duration: number | null;
	contextTags: Array<{ value: string }>;
}

export const EMPTY_ARTIST: ArtistInput = { entityId: "", kind: "unknown", creditedAs: "", hint: "" };

export const EMPTY_ALBUM: AlbumInput = {
	title: "",
	releaseDate: "",
	duration: null,
	genreId: "",
	genreHint: "",
	compilation: false,
	artists: [EMPTY_ARTIST],
};

// "" of a number input = null
export const toNumberOrNull = (value: unknown) => (value === "" || value == null ? null : Number(value));

export function toAlbumInput(album: MusicAlbum): AlbumInput {
	return {
		title: album.title,
		releaseDate: album.releaseDate ?? "",
		duration: album.duration,
		genreId: album.genreId,
		genreHint: "",
		compilation: album.compilation,
		artists: album.artists.map(({ entityId, kind, creditedAs }) => ({
			entityId,
			kind,
			creditedAs: creditedAs ?? "",
			hint: "",
		})),
	};
}

export function toListeningInput(listening: Pick<MusicListening, "date" | "duration" | "contextTags">): ListeningInput {
	return {
		date: listening.date,
		duration: listening.duration,
		contextTags: listening.contextTags.map((value) => ({ value })),
	};
}

// The rows without entity are left out
export function toSaveAlbum(album: AlbumInput): SaveAlbumBody {
	return {
		title: album.title.trim(),
		releaseDate: album.releaseDate.trim() || null,
		duration: album.duration!,
		genreId: album.genreId,
		compilation: album.compilation,
		artists: album.artists
			.filter(({ entityId }) => entityId)
			.map(({ entityId, creditedAs }) => ({ entityId, creditedAs: creditedAs.trim() || null })),
	};
}

export function toSaveListening(listening: ListeningInput): SaveListeningBody {
	return {
		date: listening.date,
		duration: listening.duration,
		contextTags: listening.contextTags.map(({ value }) => value.trim()).filter(Boolean),
	};
}

const normalize = (text: string) =>
	text
		.normalize("NFD")
		.replace(/\p{Diacritic}/gu, "")
		.toLowerCase()
		.trim();

// The rows of artist names given by an outside source: the single entity of that name (case and accents ignored)
// picked, else the name left to search
export function toArtistInputs(names: string[], entities: Entity[]): ArtistInput[] {
	return names.map((name) => {
		const matches = entities.filter((entity) => normalize(entity.name) === normalize(name));
		return matches.length === 1
			? { ...EMPTY_ARTIST, entityId: matches[0].id, kind: matches[0].kind }
			: { ...EMPTY_ARTIST, hint: name };
	});
}

// The genre of this name (case and accents ignored), else the name left to search
export function toGenreInput(name: string, genres: MusicGenre[]): Pick<AlbumInput, "genreId" | "genreHint"> {
	const genre = genres.find((genre) => normalize(genre.name) === normalize(name));
	return genre ? { genreId: genre.id, genreHint: "" } : { genreId: "", genreHint: name };
}

// The album already listened to of this title and these artists (in order, as printed), if any
export function findSameAlbum(albums: MusicAlbum[], title: string, artists: string[]) {
	const key = (names: string[]) => names.map(normalize).join(" • ");
	return albums.find(
		(album) =>
			normalize(album.title) === normalize(title) &&
			key(album.artists.map(({ creditedAs, name }) => creditedAs ?? name)) === key(artists),
	);
}
