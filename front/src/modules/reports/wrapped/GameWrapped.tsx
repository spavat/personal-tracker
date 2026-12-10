import { useSuspenseQuery } from "@tanstack/react-query";

import { yearReportQuery } from "../../game/api";
import GameCoversPost from "./GameCoversPost";
import GameSummaryPost from "./GameSummaryPost";

export default function GameWrapped({ year }: { year: string }) {
	const { data: report } = useSuspenseQuery(yearReportQuery(year));

	if (!report.games.length) {
		return <p>Aucune partie en {year}.</p>;
	}
	return (
		<div className="wrapped-posts">
			<GameSummaryPost year={year} report={report} />
			<GameCoversPost year={year} games={report.games} />
		</div>
	);
}
