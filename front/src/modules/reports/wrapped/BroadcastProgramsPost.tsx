import type { ReportResponse } from "@personal-tracker/shared/broadcast";

import { API_BASE_URL } from "../../../config";
import { coverWidth, GAP } from "./cover-grid";
import { formatTime } from "./wrapped.utils";
import WrappedPost from "./WrappedPost";

const MAX_PROGRAMS = 16;

// Posts 2 and 3: the programs with the most time, their square pictures, their rank and their time
export default function BroadcastProgramsPost({
	fileName,
	title,
	year,
	programs,
}: {
	fileName: string;
	title: string;
	year: string;
	programs: ReportResponse["programs"];
}) {
	const shown = programs.slice(0, MAX_PROGRAMS);
	const width = coverWidth(shown.length, 1);

	return (
		<WrappedPost fileName={fileName}>
			<div className="post-content theme-broadcast posters-post">
				<header>
					<span className="kicker">{title}</span>
					<span className="year">
						<span className="domain">Émissions</span>
						{year}
					</span>
				</header>
				<div className="cover-grid" style={{ gap: GAP }}>
					{shown.map((program, index) => (
						<div
							key={program.id}
							className="cover-item"
							style={{ width, height: width, fontSize: Math.max(10, width / 8) }}
						>
							{program.profile ? (
								<img className="cover" src={`${API_BASE_URL}${program.profile}`} alt={program.name} />
							) : (
								<span className="cover placeholder" style={{ padding: width / 12 }}>
									{program.name}
								</span>
							)}
							<span className="rank-badge">#{index + 1}</span>
							<span className="count-badge">{formatTime(program.minutes)}</span>
						</div>
					))}
				</div>
				{programs.length > shown.length && (
					<p className="more-programs">+{programs.length - shown.length} autres</p>
				)}
			</div>
		</WrappedPost>
	);
}
