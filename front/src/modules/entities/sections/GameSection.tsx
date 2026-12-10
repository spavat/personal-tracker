import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { entityGamesQuery } from "../../game/api";
import StatusIcon from "../../game/components/StatusIcon";
import { formatPlayDate } from "../../game/origins";
import { formatPlayDuration } from "../../game/time.utils";
import { ROLE_LABELS } from "../../game/utils";

// The games the entity is credited on, with its roles on each
export default function GameSection({ entityId }: { entityId: string }) {
	const { data: games } = useSuspenseQuery(entityGamesQuery(entityId));

	return (
		<section className="game">
			<h2>🎮 Jeux vidéo</h2>
			<table className="list alternate responsive">
				<thead>
					<tr>
						<th className="cell-text">Jeu</th>
						<th className="cell-text">Rôle</th>
						<th className="cell-icon">Statut</th>
						<th className="cell-date">Dernière partie</th>
						<th className="cell-duration">Durée totale</th>
					</tr>
				</thead>
				<tbody>
					{games.map((game) => (
						<tr key={game.id}>
							<td className="cell-text">
								<Link to="/game/details/$gameId" params={{ gameId: game.id }}>
									{game.name}
								</Link>
							</td>
							<td className="cell-text" data-label="Rôle">
								{game.contributors
									.filter((credit) => credit.entityId === entityId)
									.map((credit) => ROLE_LABELS[credit.role])
									.join(", ")}
							</td>
							<td className="cell-icon" data-label="Statut">
								<StatusIcon status={game.status} />
							</td>
							<td className="cell-date" data-label="Dernière partie">
								{game.latestPlayDate && formatPlayDate(game.latestPlayDate)}
							</td>
							<td className="cell-duration" data-label="Durée totale">
								{formatPlayDuration(game.totalDuration) || "0min"}
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</section>
	);
}
