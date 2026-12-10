import { mediaSrc } from "../../show/utils";
import { COVER_RATIO, coverWidth, GAP } from "./cover-grid";
import WrappedPost from "./WrappedPost";

type Show = { id: string; name: string; posterUrl: string | null; count: number; rank: number };

// Posts 2 and 3: a wall of posters (the ranked shows get their rank and their performance count)
export default function ShowPostersPost({
	fileName,
	title,
	year,
	shows,
	ranked = false,
}: {
	fileName: string;
	title: string;
	year: string;
	shows: Show[];
	ranked?: boolean;
}) {
	const width = coverWidth(shows.length);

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
					{shows.map((show) => (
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
					))}
				</div>
			</div>
		</WrappedPost>
	);
}
