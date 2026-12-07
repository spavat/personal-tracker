import { useSuspenseQuery } from "@tanstack/react-query";

import { yearReportQuery } from "../../broadcast/api";
import BroadcastProgramsPost from "./BroadcastProgramsPost";
import BroadcastSummaryPost from "./BroadcastSummaryPost";

export default function BroadcastWrapped({ year }: { year: string }) {
	const { data: report } = useSuspenseQuery(yearReportQuery(year));

	if (report.summary.episodes === 0) {
		return <p>Aucune émission en {year}.</p>;
	}
	const discovered = report.programs.filter(({ isNew }) => isNew);
	return (
		<div className="wrapped-posts">
			<BroadcastSummaryPost year={year} report={report} />
			<BroadcastProgramsPost
				fileName={`wrapped-${year}-emissions-2`}
				title="Top émissions"
				year={year}
				programs={report.programs}
			/>
			{discovered.length > 0 && (
				<BroadcastProgramsPost
					fileName={`wrapped-${year}-emissions-3`}
					title="Découvertes"
					year={year}
					programs={discovered}
				/>
			)}
		</div>
	);
}
