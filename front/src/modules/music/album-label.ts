import { artistName, type MusicAlbum } from "@personal-tracker/shared/music";

// The artists of an album as printed on it, in order
export const albumArtists = (album: Pick<MusicAlbum, "artists">, separator = " • ") =>
	album.artists.map(artistName).join(separator);

// "Artist • Artist - Title"
export const albumLabel = (album: Pick<MusicAlbum, "artists" | "title">) => `${albumArtists(album)} - ${album.title}`;
