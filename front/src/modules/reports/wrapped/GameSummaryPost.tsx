import type { GameOrigin, GameReportResponse } from "@personal-tracker/shared/game";

import { monthName } from "../../../utils";
import { GAME_ORIGINS } from "../../game/origins";
import ColumnBars from "./ColumnBars";
import SharesBar from "./SharesBar";
import { toSegments } from "./SharesBar.utils";
import WrappedPost from "./WrappedPost";

const format = (value: number) => value.toLocaleString("fr-FR");

// Post 1: the hours, the games played, the days played, the time per platform, per genre and per month
export default function GameSummaryPost({ year, report }: { year: string; report: GameReportResponse }) {
	const { summary, platformDistribution, genreDistribution, monthDistribution } = report;
	const hours = Math.round(summary.minutes / 60);
	const platforms = toSegments(
		platformDistribution.map(({ name, minutes, percent }) => ({
			name: name ? GAME_ORIGINS[name as GameOrigin].label : "Non précisée",
			weight: minutes,
			percent,
		})),
	);
	// left out when no game played has a genre
	const genres = genreDistribution.some(({ name }) => name)
		? toSegments(
				genreDistribution.map(({ name, minutes, percent }) => ({
					name: name || "Non classé",
					weight: minutes,
					percent,
				})),
			)
		: [];
	const busiest = monthDistribution.reduce((best, month) => (month.minutes > best.minutes ? month : best));

	return (
		<WrappedPost fileName={`wrapped-${year}-jeux-1`}>
			<div className="post-content theme-game game-summary">
				<header>
					<span className="kicker">En chiffres</span>
					<span className="year">
						<span className="domain">Jeux vidéo</span>
						{year}
					</span>
				</header>
				<div className="game-figures">
					<div className="key-figure">
						<span className="big-number">{format(hours)}</span>
						<span className="big-label">{hours > 1 ? "heures de jeu" : "heure de jeu"}</span>
					</div>
					<div className="key-figures">
						<div className="key-figure secondary">
							<span className="big-number">{format(summary.games)}</span>
							<span className="big-label">{summary.games > 1 ? "jeux joués" : "jeu joué"}</span>
						</div>
						<div className="key-figure secondary">
							<span className="big-number">{format(summary.days)}</span>
							<span className="big-label">{summary.days > 1 ? "jours de jeu" : "jour de jeu"}</span>
						</div>
					</div>
				</div>
				{platforms.length > 0 && <SharesBar title="Plateforme" segments={platforms} />}
				{genres.length > 0 && <SharesBar title="Genre" segments={genres} />}
				<ColumnBars
					title={`Par mois · pic en ${monthName(busiest.month)}`}
					columns={monthDistribution.map(({ month, minutes }) => ({
						key: String(month),
						label: monthName(month, "narrow"),
						value: minutes,
					}))}
				/>
			</div>
		</WrappedPost>
	);
}
