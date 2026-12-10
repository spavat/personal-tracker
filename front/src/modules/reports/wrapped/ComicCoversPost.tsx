import type { ReportResponse } from "@personal-tracker/shared/comic";

import { coverSrc } from "../../comic/images";
import { COVER_RATIO, coverWidth, GAP } from "./cover-grid";
import WrappedPost from "./WrappedPost";

// Post 3: the covers of all the works read
export default function ComicCoversPost({ year, works }: { year: string; works: ReportResponse["works"] }) {
	const count = works.length;
	const width = coverWidth(count);

	return (
		<WrappedPost fileName={`wrapped-${year}-bd-3`}>
			<div className="post-content theme-comic covers-post">
				<header>
					<span className="kicker">
						{count} œuvre{count > 1 ? "s" : ""} lue{count > 1 ? "s" : ""}
					</span>
					<span className="year">
						<span className="domain">Manga / BD</span>
						{year}
					</span>
				</header>
				<div className="cover-grid" style={{ gap: GAP }}>
					{works.map((work) => (
						<div
							key={work.id}
							className={`cover-item${work.status === "abandoned" ? " abandoned" : ""}`}
							style={{ width, height: width * COVER_RATIO, fontSize: Math.max(10, width / 8) }}
						>
							{work.cover ? (
								<img className="cover" src={coverSrc(work.cover)} alt={work.title} />
							) : (
								<span className="cover placeholder" style={{ padding: width / 12 }}>
									{work.title}
								</span>
							)}
							<span className="language-badge">{work.language.toUpperCase()}</span>
							{work.status === "abandoned" && <span className="ribbon">Abandonné</span>}
						</div>
					))}
				</div>
			</div>
		</WrappedPost>
	);
}
