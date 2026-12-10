import type { GetReportResponse } from "@personal-tracker/shared/music";

import { API_BASE_URL } from "../../../config";
import { GAP } from "./cover-grid";
import { formatTime } from "./wrapped.utils";
import WrappedPost from "./WrappedPost";
import { POST_WIDTH } from "./WrappedPost.utils";

// the post's width, its padding taken out, split in the columns
const columnWidth = (columns: number) => Math.floor((POST_WIDTH - 2 * 90 - (columns - 1) * GAP) / columns);
// the first 3 on the first row, the others 5 per row on 2 rows
const PODIUM = 3;
const PODIUM_WIDTH = columnWidth(PODIUM);
const WIDTH = columnWidth(5);
const MAX_ARTISTS = PODIUM + 2 * 5;

// Post 2: the artists listened to the most (the first 13 of the report's 15), their portraits (the first 3 bigger), their rank,
// their name and time
export default function MusicArtistsPost({ year, artists }: { year: string; artists: GetReportResponse["artists"] }) {
	return (
		<WrappedPost fileName={`wrapped-${year}-musique-2`}>
			<div className="post-content theme-music music-artists">
				<header>
					<span className="kicker">Top artistes</span>
					<span className="year">
						<span className="domain">Musique</span>
						{year}
					</span>
				</header>
				<div className="cover-grid ranking-grid" style={{ columnGap: GAP, rowGap: 36 }}>
					{artists.slice(0, MAX_ARTISTS).map((artist, index) => {
						const width = index < PODIUM ? PODIUM_WIDTH : WIDTH;
						return (
							<figure
								key={`${index}-${artist.name}`}
								className={index < PODIUM ? "podium" : undefined}
								style={{ width }}
							>
								<div className="cover-item" style={{ width, height: width, fontSize: width / 8 }}>
									{artist.picture ? (
										<img
											className="cover"
											src={`${API_BASE_URL}${artist.picture}`}
											alt={artist.name}
										/>
									) : (
										<span className="cover placeholder initial">{artist.name.charAt(0)}</span>
									)}
									<span className="rank-badge">#{index + 1}</span>
								</div>
								<figcaption>
									<span className="artist-name">{artist.name}</span>
									<span className="artist-time">{formatTime(artist.duration)}</span>
								</figcaption>
							</figure>
						);
					})}
				</div>
			</div>
		</WrappedPost>
	);
}
