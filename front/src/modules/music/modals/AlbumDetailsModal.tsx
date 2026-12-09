import { useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import ContextTagBadge from "../../../components/display/ContextTagBadge";
import NodeLinksView from "../../../components/links/NodeLinksView";
import Modal from "../../../components/modal/Modal";
import { formatDate, formatFullDate, getDurationString } from "../../../utils";
import { albumQuery } from "../api";
import AlbumArtistLinks from "../components/AlbumArtistLinks";

// "1997" or the full date
const releaseLabel = (releaseDate: string) => (releaseDate.length === 4 ? releaseDate : formatFullDate(releaseDate));

// An album, read only: its fields, its artists (to their page), its listenings (most recent first) and its links
export default function AlbumDetailsModal({ albumId, returnTo }: { albumId: string; returnTo: string }) {
	const navigate = useNavigate();
	const { data: album } = useSuspenseQuery(albumQuery(albumId));

	function closeModal() {
		navigate({ to: returnTo, replace: true, resetScroll: false });
	}

	const row = (label: string, value: React.ReactNode) => (
		<>
			<span>
				{label} : {value}
			</span>
			<br />
		</>
	);

	return (
		<Modal className="modal dialog-medium album-details" isOpen={true} onClose={closeModal} hasCloseBtn={true}>
			<div className="dialog-header">
				<h2 id="dialog-title">{album.title}</h2>
			</div>
			<div className="dialog-body">
				<div className="album-infos">
					{row(album.artists.length > 1 ? "Artistes" : "Artiste", <AlbumArtistLinks album={album} />)}
					{row("Sortie", <b>{album.releaseDate ? releaseLabel(album.releaseDate) : "????"}</b>)}
					{row("Durée", <b>{getDurationString(album.duration)}</b>)}
					{row("Genre", <b>{album.genre}</b>)}
					{album.compilation && (
						<span>
							<i className="fa-solid fa-layer-group"></i> Compilation
						</span>
					)}
				</div>

				<section className="album-listenings">
					<h3>
						{album.listenings.length} écoute{album.listenings.length > 1 && "s"}
					</h3>
					<ul>
						{album.listenings.map((listening) => (
							<li key={listening.id}>
								{formatDate(listening.date)}
								{listening.duration !== null && (
									<span className="partial">
										{" "}
										· {getDurationString(listening.duration)} (partielle)
									</span>
								)}
								{listening.contextTags.map((tag) => (
									<ContextTagBadge key={tag} name={tag} />
								))}
							</li>
						))}
					</ul>
				</section>

				<NodeLinksView nodeId={album.id} />
			</div>
		</Modal>
	);
}
