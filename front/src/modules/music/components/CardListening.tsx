import { listeningDuration, type MusicListening } from "@personal-tracker/shared/music";
import { Link, useLocation } from "@tanstack/react-router";

import ContextTagBadge from "../../../components/display/ContextTagBadge";
import { getDurationString } from "../../../utils";
import AlbumArtistLinks from "./AlbumArtistLinks";
import AlbumArtistPictures from "./AlbumArtistPictures";

// A listening of the history: its album's artists, title (opening its details over the history) and release year,
// the time listened and its context tags
export default function CardListening({ listening, period }: { listening: MusicListening; period: string }) {
	const location = useLocation();
	const { album } = listening;

	return (
		<div className="card_item listening">
			<AlbumArtistPictures artists={album.artists} />
			<div>
				<span className="subtitle">
					<AlbumArtistLinks album={album} separator=", " />
				</span>
				<br />
				<span className="title">
					<Link
						to="/music/history/$period/album/$albumId"
						params={{ period, albumId: album.id }}
						search={{ returnTo: location.pathname }}
						replace
						resetScroll={false}
						mask={{ to: "/music/history/$period", params: { period } }}
					>
						{album.title}
					</Link>
				</span>{" "}
				({album.releaseDate?.substring(0, 4) ?? "????"})
				<br />
				{getDurationString(listeningDuration(listening))}
				{listening.duration !== null && (
					<span className="partial" title="Écoute partielle">
						{" "}
						<i className="fa-solid fa-circle-half-stroke"></i>
					</span>
				)}
				{listening.contextTags.length > 0 && (
					<div>
						{listening.contextTags.map((tag) => (
							<ContextTagBadge key={tag} name={tag} />
						))}
					</div>
				)}
			</div>
		</div>
	);
}
