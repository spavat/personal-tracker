import type { AlbumArtist } from "@personal-tracker/shared/music";

import { KIND_ICONS } from "../../../components/entities/entity-kinds";
import { API_BASE_URL } from "../../../config";

// An artist's portrait, or the icon of its kind without one
function ArtistPicture({ artist, className }: { artist: AlbumArtist; className: string }) {
	if (!artist.picture) {
		return (
			<div className={className} title={artist.name}>
				<i className={`fa-solid ${KIND_ICONS[artist.kind]}`}></i>
			</div>
		);
	}
	return (
		<img src={`${API_BASE_URL}${artist.picture}`} alt="" title={artist.name} className={className} loading="lazy" />
	);
}

// The album's picture (it has no artwork): its first artist's portrait, the other artists' small over its bottom
export default function AlbumArtistPictures({ artists }: { artists: Array<AlbumArtist> }) {
	const [first, ...others] = artists;
	return (
		<div className="album-pictures">
			<ArtistPicture artist={first} className="portrait-card" />
			{others.length > 0 && (
				<div className="other-artists">
					{others.map((artist) => (
						<ArtistPicture key={artist.entityId} artist={artist} className="portrait-small" />
					))}
				</div>
			)}
		</div>
	);
}
