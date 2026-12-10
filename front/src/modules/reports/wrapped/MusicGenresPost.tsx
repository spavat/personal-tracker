import type { GetReportResponse } from "@personal-tracker/shared/music";

import { capitalize, formatTime } from "./wrapped.utils";
import WrappedPost from "./WrappedPost";

// Post 3: the genres listened to the most (the report keeps 10), their share of the time and their first artists
export default function MusicGenresPost({ year, report }: { year: string; report: GetReportResponse }) {
	const total = report.stats.totalDuration || 1;

	return (
		<WrappedPost fileName={`wrapped-${year}-musique-3`}>
			<div className="post-content theme-music music-genres">
				<header>
					<span className="kicker">Top genres</span>
					<span className="year">
						<span className="domain">Musique</span>
						{year}
					</span>
				</header>
				<ol>
					{report.genres.map((genre, index) => (
						<li key={genre.name}>
							<span className="rank">{index + 1}</span>
							<div className="genre">
								<div className="genre-line">
									<span className="name">{capitalize(genre.name)}</span>
									<span className="count">
										{Math.round((genre.duration / total) * 100)} % · {formatTime(genre.duration)}
									</span>
								</div>
								<span className="genre-artists">
									{genre.artists.map(({ name }) => name).join(" · ")}
								</span>
							</div>
						</li>
					))}
				</ol>
			</div>
		</WrappedPost>
	);
}
