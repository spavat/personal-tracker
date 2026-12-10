import type { ComicKind, Demographic, ReadingUnit, ReportResponse } from "@personal-tracker/shared/comic";

import { languageName } from "../../../utils";
import { DEMOGRAPHIC_LABELS, KIND_LABELS, UNIT_LABELS } from "../../comic/utils";
import SharesBar from "./SharesBar";
import { OTHER_COLOR, toSegments } from "./SharesBar.utils";
import { capitalize } from "./wrapped.utils";
import WrappedPost from "./WrappedPost";

const format = (value: number) => value.toLocaleString("fr-FR");

// Post 1: the units read, the works, the reading days, the shares by type, demographic (manga) and language
export default function ComicSummaryPost({ year, report }: { year: string; report: ReportResponse }) {
	const { summary } = report;
	const units = (Object.keys(UNIT_LABELS) as Array<ReadingUnit>).filter((unit) => summary.units[unit] > 0);
	const kinds = toSegments(
		report.kindDistribution.map(({ name, weight, percent }) => ({
			name: KIND_LABELS[name as ComicKind] ?? name,
			weight,
			percent,
		})),
	);
	// the manga without a demographic last, greyed
	const demographics = toSegments(
		report.demographicDistribution
			.filter(({ name }) => name)
			.map(({ name, weight, percent }) => ({
				name: DEMOGRAPHIC_LABELS[name as Demographic] ?? name,
				weight,
				percent,
			})),
	);
	const unclassified = report.demographicDistribution.find(({ name }) => !name);
	if (unclassified) {
		demographics.push({
			name: "Non classé",
			weight: unclassified.weight,
			percent: unclassified.percent,
			color: OTHER_COLOR,
		});
	}
	const languages = toSegments(
		report.languageDistribution.map(({ name, weight, percent }) => ({
			name: capitalize(languageName(name)),
			weight,
			percent,
		})),
	);

	return (
		<WrappedPost fileName={`wrapped-${year}-bd-1`}>
			<div className="post-content theme-comic summary">
				<header>
					<span className="kicker">En chiffres</span>
					<span className="year">
						<span className="domain">Manga / BD</span>
						{year}
					</span>
				</header>
				<div className="unit-figures">
					{units.map((unit) => (
						<div key={unit} className="key-figure">
							<span className="big-number">{format(summary.units[unit])}</span>
							<span className="big-label">{UNIT_LABELS[unit][summary.units[unit] > 1 ? 1 : 0]}</span>
						</div>
					))}
				</div>
				<div className="key-figures">
					<div className="key-figure secondary">
						<span className="big-number">{format(summary.works)}</span>
						<span className="big-label">{summary.works > 1 ? "œuvres" : "œuvre"}</span>
					</div>
					<div className="key-figure secondary">
						<span className="big-number">{format(summary.days)}</span>
						<span className="big-label">{summary.days > 1 ? "jours de lecture" : "jour de lecture"}</span>
					</div>
				</div>
				<SharesBar title="Type" segments={kinds} />
				{demographics.length > 0 && <SharesBar title="Démographie" segments={demographics} />}
				<SharesBar title="Langue" segments={languages} />
			</div>
		</WrappedPost>
	);
}
