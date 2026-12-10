import type { ReportResponse } from "@personal-tracker/shared/comic";

import { coverSrc } from "../../comic/images";
import { formatUnitCounts } from "../../comic/utils";
import { COVER_RATIO, GAP } from "./cover-grid";
import WrappedPost from "./WrappedPost";
import { POST_WIDTH } from "./WrappedPost.utils";

const MAX_WORKS = 15;
const COLUMNS = 5;
// the post's width, its padding taken out, split in the columns
const WIDTH = Math.floor((POST_WIDTH - 2 * 90 - (COLUMNS - 1) * GAP) / COLUMNS);

// Post 2: the works read the most (in chapter-equivalents), their covers, their rank and their units
export default function ComicRankingPost({ year, works }: { year: string; works: ReportResponse["works"] }) {
	return (
		<WrappedPost fileName={`wrapped-${year}-bd-2`}>
			<div className="post-content theme-comic ranking-post">
				<header>
					<span className="kicker">Classement</span>
					<span className="year">
						<span className="domain">Manga / BD</span>
						{year}
					</span>
				</header>
				<div className="cover-grid ranking-grid" style={{ gap: GAP }}>
					{works.slice(0, MAX_WORKS).map((work, index) => (
						<figure key={work.id} style={{ width: WIDTH }}>
							<div
								className="cover-item"
								style={{ width: WIDTH, height: WIDTH * COVER_RATIO, fontSize: WIDTH / 8 }}
							>
								{work.cover ? (
									<img className="cover" src={coverSrc(work.cover)} alt={work.title} />
								) : (
									<span className="cover placeholder" style={{ padding: WIDTH / 12 }}>
										{work.title}
									</span>
								)}
								<span className="rank-badge">#{index + 1}</span>
							</div>
							<figcaption>{formatUnitCounts(work.units)}</figcaption>
						</figure>
					))}
				</div>
			</div>
		</WrappedPost>
	);
}
