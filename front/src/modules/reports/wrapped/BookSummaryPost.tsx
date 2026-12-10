import type { GetReportResponse } from "@personal-tracker/shared/book";

import { languageName } from "../../../utils";
import { BOOK_TYPE_LABELS } from "../../book/utils";
import Ranking from "./Ranking";
import SharesBar from "./SharesBar";
import { OTHER_COLOR, SEGMENT_COLORS, toSegments } from "./SharesBar.utils";
import { capitalize } from "./wrapped.utils";
import WrappedPost from "./WrappedPost";

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`;

// Post 1: the books finished, the reading days, the languages, fiction or not, where, the genres
export default function BookSummaryPost({ year, report }: { year: string; report: GetReportResponse }) {
	const countOf = (status: string) => report.statusDistribution.find(({ name }) => name === status)?.books ?? 0;
	const finished = countOf("complete");
	const others = [
		countOf("in-progress") && plural(countOf("in-progress"), "livre") + " en cours",
		countOf("abandoned") &&
			plural(countOf("abandoned"), "livre") + " abandonné" + (countOf("abandoned") > 1 ? "s" : ""),
	].filter(Boolean);

	const languages = toSegments(
		report.langDistribution.map((item) => ({
			name: item.name ? capitalize(languageName(item.name)) : "Inconnue",
			weight: item.chapters,
			percent: item.percent,
		})),
	);
	// fiction first, the books not classified last
	const typeOrder = ["fiction", "non-fiction", ""];
	const types = report.typeDistribution
		.toSorted((a, b) => typeOrder.indexOf(a.name) - typeOrder.indexOf(b.name))
		.map((item) => ({
			name: item.name ? BOOK_TYPE_LABELS[item.name as keyof typeof BOOK_TYPE_LABELS] : "Non classé",
			weight: item.books,
			percent: item.percent,
			color: item.name === "fiction" ? SEGMENT_COLORS[0] : item.name ? SEGMENT_COLORS[2] : OTHER_COLOR,
		}));
	// the books without a genre count in the percents, not in the list
	const genres = report.genreDistribution.filter(({ name }) => name);

	return (
		<WrappedPost fileName={`wrapped-${year}-livres-1`}>
			<div className="post-content theme-book summary">
				<header>
					<span className="kicker">En chiffres</span>
					<span className="year">
						<span className="domain">Livres</span>
						{year}
					</span>
				</header>
				<div className="key-figures">
					<div className="key-figure">
						<span className="big-number">{finished}</span>
						<span className="big-label">{finished > 1 ? "livres terminés" : "livre terminé"}</span>
						{others.length > 0 && <span className="small-label">et {others.join(", ")}</span>}
					</div>
					<div className="key-figure secondary">
						<span className="big-number">{report.readingDays}</span>
						<span className="big-label">
							{report.readingDays > 1 ? "jours de lecture" : "jour de lecture"}
						</span>
					</div>
				</div>
				{languages.length > 0 && <SharesBar title="Langue" segments={languages} />}
				{types.length > 0 && <SharesBar title="Type" segments={types} />}
				<div className="distributions">
					{report.tagDistribution.length > 0 && <Ranking title="Où" items={report.tagDistribution} />}
					{genres.length > 0 && <Ranking title="Genres" items={genres} />}
					{report.subgenreDistribution.length > 0 && (
						<Ranking title="Sous-genres" items={report.subgenreDistribution} />
					)}
				</div>
			</div>
		</WrappedPost>
	);
}
