import type { GetReportResponse } from "@personal-tracker/shared/music";

import { getDurationString, monthName } from "../../../utils";
import ColumnBars from "./ColumnBars";
import { releaseYearColumns } from "./MusicSummaryPost.utils";
import WrappedPost from "./WrappedPost";

const format = (value: number) => value.toLocaleString("fr-FR");

// Post 1: the time, the albums, the artists, the listening days, the average per day, the months, the release years
export default function MusicSummaryPost({ year, report }: { year: string; report: GetReportResponse }) {
	const { stats } = report;
	const hours = Math.round(stats.totalDuration / 60);
	const days = Math.round(hours / 24);
	const months = report.months.map(({ month, duration }) => ({
		key: month,
		label: monthName(Number(month.slice(5)), "narrow"),
		value: duration,
	}));
	const busiest = report.months.reduce((best, month) => (month.duration > best.duration ? month : best));

	return (
		<WrappedPost fileName={`wrapped-${year}-musique-1`}>
			<div className="post-content theme-music music-summary">
				<header>
					<span className="kicker">En chiffres</span>
					<span className="year">
						<span className="domain">Musique</span>
						{year}
					</span>
				</header>
				<div className="music-figures">
					<div className="key-figure">
						<span className="big-number">{format(hours)}</span>
						<span className="big-label">
							{hours > 1 ? "heures" : "heure"}
							{days > 0 && ` · ≈ ${format(days)} ${days > 1 ? "jours" : "jour"} d'écoute`}
						</span>
					</div>
					<div className="key-figures">
						<div className="key-figure secondary">
							<span className="big-number">{format(stats.albumsCount)}</span>
							<span className="big-label">albums & EP</span>
						</div>
						<div className="key-figure secondary">
							<span className="big-number">{format(stats.artistsCount)}</span>
							<span className="big-label">{stats.artistsCount > 1 ? "artistes" : "artiste"}</span>
						</div>
						<div className="key-figure secondary">
							<span className="big-number">{format(stats.uniqueDaysCount)}</span>
							<span className="big-label">
								{stats.uniqueDaysCount > 1 ? "jours en musique" : "jour en musique"}
							</span>
							<span className="small-label">sur {format(stats.periodDaysCount)}</span>
						</div>
						<div className="key-figure secondary">
							<span className="big-number">
								{getDurationString(stats.averageDurationByDay, { withDays: false }).trim() || "0min"}
							</span>
							<span className="big-label">par jour en moyenne</span>
						</div>
					</div>
				</div>
				<ColumnBars title={`Par mois · pic en ${monthName(Number(busiest.month.slice(5)))}`} columns={months} />
				<ColumnBars
					title="Par année de sortie"
					columns={releaseYearColumns(report.releaseYears, Number(year))}
				/>
			</div>
		</WrappedPost>
	);
}
