import type { SeriesTreeItem } from "@personal-tracker/shared/book";

import { useSuspenseQuery } from "@tanstack/react-query";
import { Outlet, useLocation, useNavigate } from "@tanstack/react-router";

import { countMembers } from "../../../components/series/series-tree";
import SeriesParents from "../../../components/series/SeriesParents";
import SeriesTree from "../../../components/series/SeriesTree";
import { useIsOwner } from "../../../hooks/use-is-owner";
import { seriesDetailsQuery } from "../api";
import CardBook from "../components/CardBook";

type BookItem = Extract<SeriesTreeItem, { kind: "book" }>;

// A series and its tree: books and sub-series, each level in its order, the books numbered in reading order
export default function SeriesDetails({ seriesId }: { seriesId: string }) {
	const navigate = useNavigate();
	const location = useLocation();
	const isOwner = useIsOwner();
	const { data: series } = useSuspenseQuery(seriesDetailsQuery(seriesId));
	const nbBooks = countMembers(series.items);
	const firstOrders = firstReadingOrders(series.items);

	function openModal(action: "edit" | "delete") {
		navigate({
			to: action === "edit" ? "/book/series/$seriesId/edit" : "/book/series/$seriesId/delete",
			params: { seriesId },
			search: { returnTo: location.pathname },
			replace: true,
			resetScroll: false,
			mask: { to: "/book/series/$seriesId", params: { seriesId } },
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
			<SeriesParents parents={series.parents} to="/book/series/$seriesId" />
			<p>
				{nbBooks} livre{nbBooks > 1 ? "s" : ""}
			</p>
			<SeriesTree
				items={series.items}
				to="/book/series/$seriesId"
				renderMembers={(books: BookItem[]) =>
					books.map((item) => (
						<CardBook
							key={item.book.id}
							book={item.book}
							label={item.positionLabel}
							readingOrder={item.readingOrder}
							coverTransition={firstOrders.get(item.book.id) === item.readingOrder}
						/>
					))
				}
			/>

			<Outlet />
		</div>
	);
}

// the "#n" where each book shows first: a book in two sub-series shows twice, only its first card takes the
// cover transition (a transition name must be unique on the page)
function firstReadingOrders(items: SeriesTreeItem[], orders = new Map<string, number>()) {
	for (const item of items) {
		if (item.kind === "series") {
			firstReadingOrders(item.items, orders);
		} else if (!orders.has(item.book.id)) {
			orders.set(item.book.id, item.readingOrder);
		}
	}
	return orders;
}
