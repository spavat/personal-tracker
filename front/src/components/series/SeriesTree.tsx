import type { ReactNode } from "react";

import { Link } from "@tanstack/react-router";

import type { SeriesRoute } from "./SeriesPath";

import { isSubSeries, type SeriesTreeNode } from "./series-tree";

// One level of a series: consecutive members in a grid (drawn by the domain), a sub-series as an indented section
// of its own
export default function SeriesTree<Leaf>({
	items,
	to,
	renderMembers,
}: {
	items: SeriesTreeNode<Leaf>[];
	to: SeriesRoute;
	// the cards of consecutive members
	renderMembers: (members: Leaf[]) => ReactNode;
}) {
	const blocks: Array<SeriesTreeNode<Leaf>[]> = [];
	for (const item of items) {
		const last = blocks.at(-1);
		if (!isSubSeries(item) && last && !isSubSeries(last[0])) {
			last.push(item);
		} else {
			blocks.push([item]);
		}
	}
	return blocks.map((block, index) => {
		const first = block[0];
		if (isSubSeries(first)) {
			return (
				<section key={first.series.id} className="sub-series">
					<h3>
						{first.positionLabel && <span className="series-label">{first.positionLabel}</span>}
						<Link to={to} params={{ seriesId: first.series.id }}>
							{first.series.title}
						</Link>
					</h3>
					<SeriesTree items={first.items} to={to} renderMembers={renderMembers} />
				</section>
			);
		}
		return (
			<div key={`members-${index}`} className="grid">
				{renderMembers(block as Leaf[])}
			</div>
		);
	});
}
