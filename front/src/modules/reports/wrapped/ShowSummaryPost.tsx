import type { GetReportResponse } from "@personal-tracker/shared/show";

import { countryName } from "../../../utils";
import { SPECTACLE_TYPE_LABELS } from "../../show/constants";
import Ranking from "./Ranking";
import SharesBar from "./SharesBar";
import { toSegments } from "./SharesBar.utils";

const UNCLASSIFIED_COLOR = "rgb(255 255 255 / 15%)";
import WrappedPost from "./WrappedPost";

// Post 1: the shows, the performances, the new shows, the countries, the types, the tags
export default function ShowSummaryPost({ year, report }: { year: string; report: GetReportResponse }) {
	const { spectacles, performances, newSpectacles, countryDistribution, typeDistribution, tagDistribution } =
		report.stats;
	const countries = toSegments(
		countryDistribution.map(({ code, count }) => ({
			name: countryName(code),
			weight: count,
			percent: Math.round((count / performances) * 100),
		})),
	);

	// the classified ones by share, the spectacles not classified last
	const unclassified = typeDistribution.find(({ name }) => !name);
	const classified = typeDistribution.filter(({ name }) => name);
	const types = classified.length
		? [
				...toSegments(
					classified.map((item) => ({
						name: SPECTACLE_TYPE_LABELS[item.name as keyof typeof SPECTACLE_TYPE_LABELS] ?? item.name,
						weight: item.spectacles,
						percent: item.percent,
					})),
				),
				...(unclassified
					? [
							{
								name: "Non classé",
								weight: unclassified.spectacles,
								percent: unclassified.percent,
								color: UNCLASSIFIED_COLOR,
							},
						]
					: []),
			]
		: [];

	return (
		<WrappedPost fileName={`wrapped-${year}-spectacles-1`}>
			<div className="post-content theme-show show-summary">
				<header>
					<span className="kicker">En chiffres</span>
					<span className="year">
						<span className="domain">Spectacles</span>
						{year}
					</span>
				</header>
				<div className="show-figures">
					<div>
						<div className="key-figures">
							<div className="key-figure">
								<span className="big-number">{spectacles}</span>
								<span className="big-label">{spectacles > 1 ? "spectacles" : "spectacle"}</span>
							</div>
							<div className="key-figure secondary">
								<span className="big-number">{performances}</span>
								<span className="big-label">
									{performances > 1 ? "représentations" : "représentation"}
								</span>
							</div>
						</div>
						{newSpectacles > 0 && (
							<p className="news">
								dont {newSpectacles} {newSpectacles > 1 ? "nouveaux" : "nouveau"}
							</p>
						)}
					</div>
					<SharesBar title="Pays" segments={countries} />
					{types.length > 0 && <SharesBar title="Type" segments={types} />}
				</div>
				{tagDistribution.length > 0 && (
					<div className="distributions">
						<Ranking title="Tags" items={tagDistribution} />
					</div>
				)}
			</div>
		</WrappedPost>
	);
}
