import { useSuspenseQuery } from "@tanstack/react-query";

import { yearReportQuery } from "../../music/api";
import MusicArtistsPost from "./MusicArtistsPost";
import MusicGenresPost from "./MusicGenresPost";
import MusicSummaryPost from "./MusicSummaryPost";

export default function MusicWrapped({ year }: { year: string }) {
	const { data: report } = useSuspenseQuery(yearReportQuery(year));

	if (!report.hasData) {
		return <p>Aucune écoute en {year}.</p>;
	}
	return (
		<div className="wrapped-posts">
			<MusicSummaryPost year={year} report={report} />
			<MusicArtistsPost year={year} artists={report.artists} />
			<MusicGenresPost year={year} report={report} />
		</div>
	);
}
