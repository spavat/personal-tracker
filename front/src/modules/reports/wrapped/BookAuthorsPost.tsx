import type { GetReportResponse } from "@personal-tracker/shared/book";

import { coverSrc } from "../../book/utils";
import WrappedPost from "./WrappedPost";

const MAX_AUTHORS = 5;
const MAX_COVERS = 8;

// Post 2: the authors read the most (by chapters), with the books read
export default function BookAuthorsPost({ year, report }: { year: string; report: GetReportResponse }) {
	const authors = report.authorDistribution
		.toSorted((a, b) => b.chapters - a.chapters || b.days - a.days)
		.slice(0, MAX_AUTHORS);

	return (
		<WrappedPost fileName={`wrapped-${year}-livres-2`}>
			<div className="post-content theme-book authors">
				<header>
					<span className="kicker">Top auteur·ices</span>
					<span className="year">
						<span className="domain">Livres</span>
						{year}
					</span>
				</header>
				<ol>
					{authors.map((author, index) => (
						<li key={author.entityId}>
							<span className="rank">{index + 1}</span>
							{author.picture ? (
								<img className="portrait" src={coverSrc(author.picture)} alt="" />
							) : (
								<span className="portrait placeholder">{author.name.charAt(0)}</span>
							)}
							<div className="author">
								<div className="author-line">
									<span className="name">{author.name}</span>
									<span className="count">
										{author.chapters} chapitre{author.chapters > 1 ? "s" : ""}
									</span>
								</div>
								<div className="covers">
									{author.readBooks.slice(0, MAX_COVERS).map((book) =>
										book.cover ? (
											<img
												key={book.id}
												className="cover"
												src={coverSrc(book.cover)}
												alt={book.title}
											/>
										) : (
											<span key={book.id} className="cover placeholder">
												{book.title}
											</span>
										),
									)}
									{author.readBooks.length > MAX_COVERS && (
										<span className="more">+{author.readBooks.length - MAX_COVERS}</span>
									)}
								</div>
							</div>
						</li>
					))}
				</ol>
			</div>
		</WrappedPost>
	);
}
