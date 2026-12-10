import { Game } from "@personal-tracker/shared/game";
import { Link } from "@tanstack/react-router";

import { API_BASE_URL } from "../../../config";
import { formatPlayDate, formatPlayDay } from "../origins";
import { formatPlayDuration } from "../time.utils";
import { creditNames } from "../utils";
import PlayDate from "./PlayDate";
import StatusIcon from "./StatusIcon";

export default function GameCardGame({ game }: { game: Game }) {
	let lastPlayString = "";
	if (Array.isArray(game.plays) && game.plays.length > 0) {
		const lastPlay = game.plays[game.plays.length - 1];
		lastPlayString = `📅 ${formatPlayDate(lastPlay.date)}`;
	}
	let totalDuration = "";
	if (Array.isArray(game.plays) && game.plays.length > 0) {
		const duration = game.plays.reduce((sum: number, play) => sum + (play.duration ?? 0), 0);
		totalDuration = `⏱️ ${formatPlayDuration(duration) || "0min"}`;
	}

	return (
		<div key={`${game.name}`} className="card_item">
			{game.status === "complete" && (
				<span className="status complete">
					<StatusIcon status={game.status} />
				</span>
			)}
			{game.header && (
				// the same link as the title: left out of the keyboard and screen reader order
				<Link to="/game/details/$gameId" params={{ gameId: game.id }} tabIndex={-1} aria-hidden="true">
					<img src={`${API_BASE_URL}${game.header}`} alt="" className="game-header-card" />
				</Link>
			)}
			<span className="title">
				<Link to="/game/details/$gameId" params={{ gameId: game.id }}>
					{game.name}
				</Link>
			</span>{" "}
			- <span className="subtitle">{creditNames(game.contributors, "developer")}</span>
			<br />
			{lastPlayString} {totalDuration}
			<details>
				<summary>Détails de jeu ({(game.plays ?? []).length})</summary>
				<ul>
					{(game.plays ?? []).map((play) => {
						return (
							<li key={play.id}>
								<span className="monospace">
									📅 <span className="fixed_day">{formatPlayDay(play)}</span> <PlayDate {...play} /> :
									⏱️
									{formatPlayDuration(play.duration ?? 0)}
								</span>
							</li>
						);
					})}
				</ul>
			</details>
		</div>
	);
}
