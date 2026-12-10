import { useSuspenseQuery } from "@tanstack/react-query";

import { yearReportQuery } from "../../show/api";
import ShowPostersPost from "./ShowPostersPost";
import ShowSummaryPost from "./ShowSummaryPost";

export default function ShowWrapped({ year }: { year: string }) {
	const { data: report } = useSuspenseQuery(yearReportQuery(year));

	// hasData counts the years before: nothing to sum up without a performance this year
	if (report.stats.performances === 0) {
		return <p>Aucun spectacle en {year}.</p>;
	}
	const discovered = report.periodList.filter(({ isNew }) => isNew);
	return (
		<div className="wrapped-posts">
			<ShowSummaryPost year={year} report={report} />
			{discovered.length > 0 && (
				<ShowPostersPost
					fileName={`wrapped-${year}-spectacles-2`}
					title="Découvertes"
					year={year}
					shows={discovered}
				/>
			)}
			<ShowPostersPost
				fileName={`wrapped-${year}-spectacles-3`}
				title={
					<>
						Classement
						<br />
						général
					</>
				}
				year={year}
				shows={report.totalList}
				ranked
			/>
		</div>
	);
}
