// A sub-series in a tree, holding its own items
export type SeriesNode<Leaf> = {
	kind: "series";
	positionLabel: string | null;
	series: { id: string; title: string };
	items: SeriesTreeNode<Leaf>[];
};
// The tree of a series as the APIs give it: members (a book, a comic work: any kind but "series") and sub-series
export type SeriesTreeNode<Leaf> = Leaf | SeriesNode<Leaf>;

export function isSubSeries<Leaf>(item: SeriesTreeNode<Leaf>): item is SeriesNode<Leaf> {
	return (item as { kind: string }).kind === "series";
}

// the members of the whole tree (one held by two sub-series counts twice)
export function countMembers<Leaf>(items: SeriesTreeNode<Leaf>[]): number {
	return items.reduce((n, item) => n + (isSubSeries(item) ? countMembers(item.items) : 1), 0);
}
