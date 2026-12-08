import type { WorkOverview } from "@personal-tracker/shared/comic";

import { Link } from "@tanstack/react-router";

import { formatFullDate } from "../../../utils";
import { coverSrc } from "../images";
import { getStatusIcon } from "../search-fn";
import { getReadingSummary, mergeReadings, readingName } from "../utils";
import Contributors from "./Contributors";
import KindBadges from "./KindBadges";

// a work and its readings (oldest first)
// label: the work's label in the series shown ("1", "hors-série"…); readingOrder: its "#n" in the whole series
export default function CardWork({
	work,
	label,
	readingOrder,
}: {
	work: WorkOverview;
	label?: string | null;
	readingOrder?: number;
}) {
	const readings = work.readings ?? [];
	const lastReading = readings.at(-1);
	const status = getStatusIcon(work, { color: false });

	return (
		<div className="card_item">
			{work.cover && <img src={coverSrc(work.cover)} alt="" className="card-cover" />}
			{readingOrder !== undefined && <span className="reading-order smalltext">#{readingOrder}</span>}
			{label && <span className="series-label">{label}</span>}
			<span className="title">
				<span className="status">{status}</span>
				<Link to="/comic/work/$workId" params={{ workId: work.id }}>
					{work.title}
				</Link>
			</span>{" "}
			<KindBadges work={work} />
			<br />
			<span className="subtitle">
				<Contributors work={work} links />
			</span>
			<br />
			{lastReading && `📅 ${formatFullDate(lastReading.date)} ⚙️${readingName(lastReading)}`}
			<details>
				<summary>Lecture : {getReadingSummary(readings)}</summary>
				{mergeReadings(readings, { sort: "asc" }).map((reading) => (
					<div key={reading.id} className="monospace">
						{formatFullDate(reading.date)}: <b>{readingName(reading)}</b>
					</div>
				))}
			</details>
		</div>
	);
}
