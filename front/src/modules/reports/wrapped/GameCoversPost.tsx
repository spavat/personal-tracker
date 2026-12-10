import type { GameReportResponse } from "@personal-tracker/shared/game";

import { API_BASE_URL } from "../../../config";
import { coverWidth, GAP } from "./cover-grid";
import { formatTime } from "./wrapped.utils";
import WrappedPost from "./WrappedPost";

// a game's header picture: 460x215
const HEADER_RATIO = 215 / 460;

// Post 2: the header pictures of all the games played, the most played first, with their time
export default function GameCoversPost({ year, games }: { year: string; games: GameReportResponse["games"] }) {
	const count = games.length;
	const width = coverWidth(count, HEADER_RATIO);

	return (
		<WrappedPost fileName={`wrapped-${year}-jeux-2`}>
			<div className="post-content theme-game covers-post">
				<header>
					<span className="kicker">
						{count} jeu{count > 1 ? "x" : ""} joué{count > 1 ? "s" : ""}
					</span>
					<span className="year">
						<span className="domain">Jeux vidéo</span>
						{year}
					</span>
				</header>
				<div className="cover-grid" style={{ gap: GAP }}>
					{games.map((game) => (
						<div
							key={game.id}
							className="cover-item"
							style={{ width, height: width * HEADER_RATIO, fontSize: Math.max(10, width / 12) }}
						>
							{game.header ? (
								<img className="cover" src={`${API_BASE_URL}${game.header}`} alt={game.name} />
							) : (
								<span className="cover placeholder" style={{ padding: width / 24 }}>
									{game.name}
								</span>
							)}
							{game.minutes > 0 && <span className="count-badge">{formatTime(game.minutes)}</span>}
						</div>
					))}
				</div>
			</div>
		</WrappedPost>
	);
}
