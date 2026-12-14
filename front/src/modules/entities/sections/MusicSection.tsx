import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { formatDate } from "../../../utils";
import { entityAlbumsQuery } from "../../music/api";

// The albums the entity is credited on, each to its page
export default function MusicSection({ entityId }: { entityId: string }) {
	const { data: albums } = useSuspenseQuery(entityAlbumsQuery(entityId));

	return (
		<section className="music">
			<h2>🎶 Musique</h2>
			<table className="list alternate responsive">
				<thead>
					<tr>
						<th className="cell-text">Album</th>
						<th className="cell-date">Sortie</th>
						<th className="cell-number">Écoutes</th>
						<th className="cell-date">Dernière écoute</th>
					</tr>
				</thead>
				<tbody>
					{albums.map((album) => (
						<tr key={album.id}>
							<td className="cell-text">
								<Link to="/music/album/$albumId" params={{ albumId: album.id }}>
									{album.title}
								</Link>
							</td>
							<td className="cell-date" data-label="Sortie">
								{album.releaseDate?.substring(0, 4) ?? "????"}
							</td>
							<td className="cell-number" data-label="Écoutes">
								{album.listeningsCount}
							</td>
							<td className="cell-date" data-label="Dernière écoute">
								{formatDate(album.lastListening)}
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</section>
	);
}
