import type { ReportResponse } from "@personal-tracker/shared/broadcast";

import { monthName } from "../../../utils";
import { PROGRAM_TYPE_LABELS } from "../../broadcast/constants";
import ColumnBars from "./ColumnBars";
import Ranking from "./Ranking";
import SharesBar from "./SharesBar";
import { toSegments } from "./SharesBar.utils";
import WrappedPost from "./WrappedPost";

const format = (value: number) => value.toLocaleString("fr-FR");

// Post 1: the time, the episodes, the programs, the new programs, the types, the months, the tags
export default function BroadcastSummaryPost({ year, report }: { year: string; report: ReportResponse }) {
	const { summary, typeDistribution, tagDistribution, monthDistribution } = report;
	const hours = Math.round(summary.minutes / 60);
	const days = Math.round(hours / 24);
	const types = toSegments(
		typeDistribution.map(({ name, minutes, percent }) => ({
			name: name ? (PROGRAM_TYPE_LABELS[name] ?? name) : "Sans type",
			weight: minutes,
			percent,
		})),
	);
	const busiest = monthDistribution.reduce((best, month) => (month.minutes > best.minutes ? month : best));

	return (
		<WrappedPost fileName={`wrapped-${year}-emissions-1`}>
			<div className="post-content theme-broadcast broadcast-summary">
				<header>
					<span className="kicker">En chiffres</span>
					<span className="year">
						<span className="domain">Émissions</span>
						{year}
					</span>
				</header>
				<div className="broadcast-figures">
					<div className="key-figure">
						<span className="big-number">{format(hours)}</span>
						<span className="big-label">
							{hours > 1 ? "heures" : "heure"}
							{days > 0 && ` · ≈ ${format(days)} ${days > 1 ? "jours" : "jour"} d'écoute`}
						</span>
					</div>
					<div className="key-figures">
						<div className="key-figure secondary">
							<span className="big-number">{format(summary.episodes)}</span>
							<span className="big-label">{summary.episodes > 1 ? "épisodes" : "épisode"}</span>
						</div>
						<div className="key-figure secondary">
							<span className="big-number">{format(summary.programs)}</span>
							<span className="big-label">{summary.programs > 1 ? "émissions" : "émission"}</span>
							{summary.newPrograms > 0 && (
								<span className="small-label">
									dont {format(summary.newPrograms)}{" "}
									{summary.newPrograms > 1 ? "nouvelles" : "nouvelle"}
								</span>
							)}
						</div>
					</div>
				</div>
				<SharesBar title="Type" segments={types} />
				<ColumnBars
					title={`Par mois · pic en ${monthName(busiest.month)}`}
					columns={monthDistribution.map(({ month, minutes }) => ({
						key: String(month),
						label: monthName(month, "narrow"),
						value: minutes,
					}))}
				/>
				{tagDistribution.length > 0 && (
					<div className="distributions">
						<Ranking title="Tags" items={tagDistribution} />
					</div>
				)}
			</div>
		</WrappedPost>
	);
}
