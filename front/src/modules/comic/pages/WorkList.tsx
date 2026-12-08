import { type ComicKind, ComicKindSchema } from "@personal-tracker/shared/comic";
import { Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { Fragment } from "react/jsx-runtime";

import SiteLink from "../../../components/display/SiteLink";
import { PendingContent } from "../../../components/status/PendingContent";
import { useStoredValue } from "../../../hooks/stored-value";
import { useIsOwner } from "../../../hooks/use-is-owner";
import { useSortTable } from "../../../hooks/use-sort-table";
import { formatDate } from "../../../utils";
import { workListSort } from "../api";
import Contributors from "../components/Contributors";
import { getStatusIcon } from "../search-fn";
import { DEMOGRAPHIC_LABELS, KIND_LABELS } from "../utils";

export default function WorkList() {
	const navigate = useNavigate();
	const location = useLocation();
	const isOwner = useIsOwner();
	// "": every kind
	const [kind, setKind] = useStoredValue<ComicKind | "">("comic_work_list_kind", "");
	const { query, headers, isPending } = useSortTable({
		...workListSort,
		columnsList: [
			{ name: "", isSortable: false, className: "cell-index" },
			{ name: "Statut", colName: "status", isSortable: true, className: "cell-icon" },
			{ name: "Titre", colName: "title", isSortable: true, className: "cell-text" },
			{ name: "Auteur", colName: "author", isSortable: true, className: "cell-text" },
			{ name: "Type", colName: "kind", isSortable: true, className: "cell-text" },
			{ name: "Démographie", colName: "demographic", isSortable: true, className: "cell-text" },
			{ name: "Links", colName: "links", isSortable: false, className: "cell-text" },
			{ name: "Première", colName: "firstReadingDate", isSortable: true, className: "cell-date" },
			{ name: "Dernière", colName: "lastReadingDate", isSortable: true, className: "cell-date" },
			...(isOwner ? [{ name: "Actions", colName: "", isSortable: false }] : []),
		],
	});
	const works = kind ? query.data.filter((work) => work.kind === kind) : query.data;

	return (
		<>
			<label>
				Type :{" "}
				<select value={kind} onChange={(e) => setKind(e.target.value as ComicKind | "")} aria-label="Type">
					<option value="">Tous</option>
					{ComicKindSchema.options.map((value) => (
						<option key={value} value={value}>
							{KIND_LABELS[value]}
						</option>
					))}
				</select>
			</label>
			<PendingContent isPending={isPending}>
				<table className="list works alternate responsive">
					<thead>
						<tr>{headers.map((h) => h)}</tr>
					</thead>
					<tbody>
						{works.map((work, i) => (
							<tr key={work.id}>
								<td className="cell-index">{i + 1}</td>
								<td className="cell-icon">{getStatusIcon(work, { color: false })}</td>
								<td className="cell-text">
									<Link to="/comic/work/$workId" params={{ workId: work.id }}>
										{work.title}
									</Link>
								</td>
								<td className="cell-text" data-label="Auteur">
									<Contributors work={work} links />
								</td>
								<td className="cell-text" data-label="Type">
									<span className={`badge kind-${work.kind}`}>{KIND_LABELS[work.kind]}</span>
								</td>
								<td className="cell-text" data-label="Démographie">
									{work.demographic && (
										<span className="badge demographic">
											{DEMOGRAPHIC_LABELS[work.demographic]}
										</span>
									)}
								</td>
								<td className="cell-text" data-label="Links">
									{work.links.map((url) => (
										<Fragment key={url}>
											<SiteLink url={url} />{" "}
										</Fragment>
									))}
								</td>
								<td className="cell-date" data-label="Première">
									{formatDate(work.firstReadingDate)}
								</td>
								<td className="cell-date" data-label="Dernière">
									{formatDate(work.lastReadingDate)}
								</td>
								{isOwner && (
									<td data-label="Actions">
										<button
											type="button"
											title="Modifier"
											onClick={() =>
												navigate({
													to: "/comic/list/$workId/edit",
													params: { workId: work.id },
													search: { returnTo: location.pathname },
													replace: true,
													resetScroll: false,
													mask: {
														to: "/comic/list",
													},
												})
											}
										>
											<i className="fa-regular fa-pen-to-square"></i>
										</button>
									</td>
								)}
							</tr>
						))}
					</tbody>
					<tfoot>
						<tr>
							<td colSpan={11}></td>
						</tr>
					</tfoot>
				</table>
			</PendingContent>
			{isOwner && (
				<div className="fab-container">
					<button
						type="button"
						className="fab-main"
						title="Ajouter une œuvre"
						onClick={() =>
							navigate({
								to: "/comic/list/add",
								search: { returnTo: location.pathname },
								replace: true,
								resetScroll: false,
								mask: {
									to: "/comic/list",
								},
							})
						}
					>
						<div className="pulse"></div>
						<div className="heart-line">
							<i className="fa-solid fa-plus"></i>
						</div>
					</button>
				</div>
			)}
			<Outlet />
		</>
	);
}
