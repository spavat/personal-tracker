import { listeningDuration } from "@personal-tracker/shared/music";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Outlet, useLocation, useNavigate } from "@tanstack/react-router";

import ContextTagBadge from "../../../components/display/ContextTagBadge";
import DayDate from "../../../components/display/DayDate";
import NodeLinksView from "../../../components/links/NodeLinksView";
import { useIsOwner } from "../../../hooks/use-is-owner";
import { formatDate, formatFullDate, getDurationString, getPeriodDifference } from "../../../utils";
import { albumQuery } from "../api";
import AlbumArtistLinks from "../components/AlbumArtistLinks";
import AlbumArtistPictures from "../components/AlbumArtistPictures";

// "1997" or the full date
const releaseLabel = (releaseDate: string) => (releaseDate.length === 4 ? releaseDate : formatFullDate(releaseDate));

export default function AlbumDetails({ albumId }: { albumId: string }) {
	const navigate = useNavigate();
	const location = useLocation();
	const isOwner = useIsOwner();
	const { data: album } = useSuspenseQuery(albumQuery(albumId));
	const lastListening = album.listenings.at(0);
	const totalDuration = album.listenings.reduce(
		(total, listening) => total + listeningDuration({ ...listening, album }),
		0,
	);

	function openModal(
		to:
			| "/music/album/$albumId/edit"
			| "/music/album/$albumId/listening/$listeningId/edit"
			| "/music/album/$albumId/listening/$listeningId/delete",
		listeningId = "",
		returnTo = location.pathname,
	) {
		navigate({
			to,
			params: { albumId, listeningId },
			search: { returnTo },
			replace: true,
			resetScroll: false,
			mask: { to: "/music/album/$albumId", params: { albumId } },
		});
	}

	return (
		<>
			<div className="presentation">
				<div className="title">
					<h2>
						{album.title}
						{isOwner && (
							<button
								type="button"
								title="Modifier"
								onClick={() => openModal("/music/album/$albumId/edit")}
							>
								<i className="fa-regular fa-pen-to-square"></i>
							</button>
						)}
					</h2>
				</div>
				<div className="general">
					<AlbumArtistPictures artists={album.artists} />
					<div>
						<span>
							{album.artists.length > 1 ? "Artistes" : "Artiste"} :{" "}
							<b>
								<AlbumArtistLinks album={album} />
							</b>
						</span>
						<br />
						<span>
							Sortie : <b>{album.releaseDate ? releaseLabel(album.releaseDate) : "????"}</b>
						</span>
						<br />
						<span>
							Durée : <b>{getDurationString(album.duration)}</b>
						</span>
						<br />
						<span>
							Genre : <b>{album.genre}</b>
						</span>
						<br />
						{album.compilation && (
							<span>
								<i className="fa-solid fa-layer-group"></i> Compilation
							</span>
						)}
					</div>
				</div>
				<div className="description"></div>
				<div className="stats">
					<div>
						<span>
							<i className="fa-solid fa-headphones"></i> <strong>{album.listenings.length}</strong> écoute
							{album.listenings.length > 1 && "s"}
						</span>
						<br />
						<span>
							<i className="fa-solid fa-clock"></i> Temps d'écoute :{" "}
							<strong>{getDurationString(totalDuration)}</strong>
						</span>
						<br />
						{lastListening && (
							<span>
								<i className="fa-solid fa-calendar"></i> Dernière écoute :{" "}
								<strong>
									{getPeriodDifference(lastListening.date)} ({formatDate(lastListening.date)})
								</strong>
							</span>
						)}
					</div>
				</div>
			</div>

			<h2>Écoutes</h2>
			<table className="list listenings alternate responsive">
				<thead>
					<tr>
						<th className="cell-index"></th>
						<th className="cell-date">Date</th>
						<th className="cell-duration">Durée</th>
						<th className="cell-text">Tags</th>
						{isOwner && <th className="col-actions">Actions</th>}
					</tr>
				</thead>
				<tbody>
					{album.listenings.map((listening, i) => (
						<tr key={listening.id}>
							<td className="cell-index">{album.listenings.length - i}</td>
							<td className="cell-date" data-label="Date d'écoute">
								<DayDate date={listening.date} />
							</td>
							<td className="cell-duration" data-label="Durée">
								{getDurationString(listeningDuration({ ...listening, album }))}
								{listening.duration !== null && (
									<span className="partial" title="Écoute partielle">
										{" "}
										<i className="fa-solid fa-circle-half-stroke"></i>
									</span>
								)}
							</td>
							<td className="cell-text" data-label="Contexte tag">
								{listening.contextTags.map((tag) => (
									<ContextTagBadge key={tag} name={tag} />
								))}
							</td>
							{isOwner && (
								<td data-label="Actions">
									<button
										type="button"
										title="Modifier"
										onClick={() =>
											openModal("/music/album/$albumId/listening/$listeningId/edit", listening.id)
										}
									>
										<i className="fa-regular fa-pen-to-square"></i>
									</button>
									&nbsp;
									<button
										type="button"
										title="Supprimer"
										onClick={() =>
											openModal(
												"/music/album/$albumId/listening/$listeningId/delete",
												listening.id,
												// the album is deleted with its last listening: back to the list of its month
												album.listenings.length === 1
													? `/music/list/${listening.date.substring(0, 7)}`
													: undefined,
											)
										}
									>
										<i className="fa-regular fa-trash-can"></i>
									</button>
								</td>
							)}
						</tr>
					))}
				</tbody>
			</table>

			<NodeLinksView nodeId={album.id} />
			<Outlet />
		</>
	);
}
