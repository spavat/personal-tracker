import { useSuspenseQuery } from "@tanstack/react-query";

import { yearReportQuery } from "../../comic/api";
import ComicCoversPost from "./ComicCoversPost";
import ComicRankingPost from "./ComicRankingPost";
import ComicSummaryPost from "./ComicSummaryPost";

export default function ComicWrapped({ year }: { year: string }) {
	const { data: report } = useSuspenseQuery(yearReportQuery(year));

	if (report.works.length === 0) {
		return <p>Aucune lecture BD en {year}.</p>;
	}
	return (
		<div className="wrapped-posts">
			<ComicSummaryPost year={year} report={report} />
			<ComicRankingPost year={year} works={report.works} />
			<ComicCoversPost year={year} works={report.works} />
		</div>
	);
}
