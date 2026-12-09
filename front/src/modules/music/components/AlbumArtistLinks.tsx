import { artistName, type MusicAlbum } from "@personal-tracker/shared/music";
import { Link } from "@tanstack/react-router";

// The artists of an album as printed on it, in order, each linking to its entity page
export default function AlbumArtistLinks({
	album,
	separator = " • ",
}: {
	album: Pick<MusicAlbum, "artists">;
	separator?: string;
}) {
	return album.artists.map((artist, i) => (
		<span key={artist.entityId}>
			{i > 0 && separator}
			<Link to="/entities/$entityId" params={{ entityId: artist.entityId }}>
				{artistName(artist)}
			</Link>
		</span>
	));
}
