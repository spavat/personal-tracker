import type { GetReportResponse } from "@personal-tracker/shared/book";

import { coverSrc } from "../../book/utils";
import { COVER_RATIO, coverWidth, GAP } from "./cover-grid";
import WrappedPost from "./WrappedPost";

// Post 3: the covers of all the books read
export default function BookCoversPost({ year, report }: { year: string; report: GetReportResponse }) {
	const count = report.readBooks.length;
	const width = coverWidth(count);

	return (
		<WrappedPost fileName={`wrapped-${year}-livres-3`}>
			<div className="post-content theme-book covers-post">
				<header>
					<span className="kicker">
						{count} livre{count > 1 ? "s" : ""} lu{count > 1 ? "s" : ""}
					</span>
					<span className="year">
						<span className="domain">Livres</span>
						{year}
					</span>
				</header>
				<div className="cover-grid" style={{ gap: GAP }}>
					{report.readBooks.map((book) => (
						<div
							key={book.id}
							className={`cover-item${book.status === "abandoned" ? " abandoned" : ""}`}
							style={{ width, height: width * COVER_RATIO, fontSize: Math.max(10, width / 8) }}
						>
							{book.cover ? (
								<img className="cover" src={coverSrc(book.cover)} alt={book.title} />
							) : (
								<span className="cover placeholder" style={{ padding: width / 12 }}>
									{book.title}
								</span>
							)}
							{book.language && <span className="language-badge">{book.language.toUpperCase()}</span>}
							{book.status === "abandoned" && <span className="ribbon">Abandonné</span>}
						</div>
					))}
				</div>
			</div>
		</WrappedPost>
	);
}
