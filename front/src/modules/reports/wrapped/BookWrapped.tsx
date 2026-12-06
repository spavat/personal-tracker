import { useSuspenseQuery } from "@tanstack/react-query";

import { yearReportQuery } from "../../reading-book/api";
import BookAuthorsPost from "./BookAuthorsPost";
import BookCoversPost from "./BookCoversPost";
import BookSummaryPost from "./BookSummaryPost";

export default function BookWrapped({ year }: { year: string }) {
	const { data: report } = useSuspenseQuery(yearReportQuery(year));

	if (!report.hasData) {
		return <p>Aucune lecture en {year}.</p>;
	}
	return (
		<div className="wrapped-posts">
			<BookSummaryPost year={year} report={report} />
			<BookAuthorsPost year={year} report={report} />
			<BookCoversPost year={year} report={report} />
		</div>
	);
}
