import type { ReactNode } from "react";

import { mediaSrc } from "../../show/utils";
import { COVER_RATIO, coverWidth, GAP, GRID_HEIGHT, GRID_WIDTH } from "./cover-grid";
import WrappedPost from "./WrappedPost";

// a ranked wall: the podium (rank 3 or better, ties included) bigger on the first row, the others fit in the room left
// under it
const PODIUM_RANK = 3;

type Show = { id: string; name: string; posterUrl: string | null; count: number; rank: number };

// Posts 2 and 3: a wall of posters (the ranked shows get their rank and their performance count, the podium bigger)
export default function ShowPostersPost({
	fileName,
	title,
	year,
	shows,
	ranked = false,
}: {
	fileName: string;
	title: ReactNode;
	year: string;
	shows: Show[];
	ranked?: boolean;
}) {
	const podium = ranked ? shows.filter(({ rank }) => rank <= PODIUM_RANK).length : 0;
	const hasPodium = podium > 0 && podium < shows.length;
	const podiumWidth = Math.floor((GRID_WIDTH - (podium - 1) * GAP) / podium);
	const othersWidth = hasPodium
		? coverWidth(shows.length - podium, COVER_RATIO, GRID_HEIGHT - podiumWidth * COVER_RATIO - GAP)
		: coverWidth(shows.length);

	return (
		<WrappedPost fileName={fileName}>
			<div className="post-content theme-show posters-post">
				<header>
					<span className="kicker">{title}</span>
					<span className="year">
						<span className="domain">Spectacles</span>
						{year}
					</span>
				</header>
				<div className="cover-grid" style={{ gap: GAP }}>
					{shows.map((show, index) => {
						const width = hasPodium && index < podium ? podiumWidth : othersWidth;
						return (
							<div
								key={show.id}
								className="cover-item"
								style={{ width, height: width * COVER_RATIO, fontSize: Math.max(10, width / 8) }}
							>
								{show.posterUrl ? (
									<img className="cover" src={mediaSrc(show.posterUrl)} alt={show.name} />
								) : (
									<span className="cover placeholder" style={{ padding: width / 12 }}>
										{show.name}
									</span>
								)}
								{ranked && (
									<>
										<span className="rank-badge">#{show.rank}</span>
										<span className="count-badge">×{show.count}</span>
									</>
								)}
							</div>
						);
					})}
				</div>
			</div>
		</WrappedPost>
	);
}
