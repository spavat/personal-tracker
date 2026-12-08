import type { SeriesTreeItem } from "@personal-tracker/shared/comic";

import { useSuspenseQuery } from "@tanstack/react-query";
import { Outlet, useLocation, useNavigate } from "@tanstack/react-router";

import { countMembers } from "../../../components/series/series-tree";
import SeriesParents from "../../../components/series/SeriesParents";
import SeriesTree from "../../../components/series/SeriesTree";
import { useIsOwner } from "../../../hooks/use-is-owner";
import { seriesDetailsQuery } from "../api";
import CardWork from "../components/CardWork";

type WorkItem = Extract<SeriesTreeItem, { kind: "work" }>;

// A series and its tree: works and sub-series, each level in its order, the works numbered in reading order
export default function SeriesDetails({ seriesId }: { seriesId: string }) {
	const navigate = useNavigate();
	const location = useLocation();
	const isOwner = useIsOwner();
	const { data: series } = useSuspenseQuery(seriesDetailsQuery(seriesId));
	const nbWorks = countMembers(series.items);

	function openModal(action: "edit" | "delete") {
		navigate({
			to: action === "edit" ? "/comic/series/$seriesId/edit" : "/comic/series/$seriesId/delete",
			params: { seriesId },
			search: { returnTo: location.pathname },
			replace: true,
			resetScroll: false,
			mask: { to: "/comic/series/$seriesId", params: { seriesId } },
		});
	}

	return (
		<div className="details">
			<h2>
				{series.title}
				{isOwner && (
					<>
						<button type="button" title="Modifier" onClick={() => openModal("edit")}>
							<i className="fa-regular fa-pen-to-square"></i>
						</button>
						<button type="button" title="Supprimer" onClick={() => openModal("delete")}>
							<i className="fa-regular fa-trash-can"></i>
						</button>
					</>
				)}
			</h2>
			<SeriesParents parents={series.parents} to="/comic/series/$seriesId" />
			<p>
				{nbWorks} œuvre{nbWorks > 1 ? "s" : ""}
			</p>
			<SeriesTree
				items={series.items}
				to="/comic/series/$seriesId"
				renderMembers={(works: WorkItem[]) =>
					works.map((item) => (
						<CardWork
							key={`${item.work.id}-${item.readingOrder}`}
							work={item.work}
							label={item.positionLabel}
							readingOrder={item.readingOrder}
						/>
					))
				}
			/>

			<Outlet />
		</div>
	);
}
