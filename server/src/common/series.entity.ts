// A series holds items in order: members (books, comic works) and sub-series (series of their own, possibly in
// several parents). Shared by the book and comic domains.
// These functions work on all the items (a few hundred at most) and never loop, even on a cycle.

export interface SeriesItemRow {
	seriesId: string;
	position: number;
	positionLabel: string | null;
	// the book or the work
	memberId: string | null;
	childSeriesId: string | null;
}

export type SeriesRef = { id: string; title: string };

// a sub-series in a tree, with its own items
export type SeriesNode<Leaf> = {
	kind: "series";
	positionLabel: string | null;
	series: SeriesRef;
	items: Array<Leaf | SeriesNode<Leaf>>;
};

function itemsOf(seriesId: string, items: SeriesItemRow[]) {
	return items.filter((item) => item.seriesId === seriesId).toSorted((a, b) => a.position - b.position);
}

// the series directly holding this one, by title
export function parentsOf(seriesId: string, items: SeriesItemRow[], seriesById: Map<string, SeriesRef>) {
	return [...new Set(items.filter((item) => item.childSeriesId === seriesId).map((item) => item.seriesId))]
		.flatMap((id) => seriesById.get(id) ?? [])
		.toSorted((a, b) => a.title.localeCompare(b.title));
}

// every series below this one, at any depth
export function descendantsOf(seriesId: string, items: SeriesItemRow[]) {
	const found = new Set<string>();
	const toVisit = [seriesId];
	while (toVisit.length) {
		const current = toVisit.pop()!;
		for (const item of items) {
			if (item.seriesId === current && item.childSeriesId && !found.has(item.childSeriesId)) {
				found.add(item.childSeriesId);
				toVisit.push(item.childSeriesId);
			}
		}
	}
	return found;
}

// Holding these sub-series would make the series hold itself: one of them is the series, or holds it
export function createsCycle(seriesId: string, childIds: string[], items: SeriesItemRow[]) {
	return childIds.some((childId) => childId === seriesId || descendantsOf(childId, items).has(seriesId));
}

// the distinct members of the whole tree
export function treeMemberIds(seriesId: string, items: SeriesItemRow[]) {
	const seriesIds = [seriesId, ...descendantsOf(seriesId, items)];
	return [
		...new Set(
			items.filter((item) => seriesIds.includes(item.seriesId) && item.memberId).map((item) => item.memberId!),
		),
	];
}

// The tree of the series, each level in order. The members get their reading order ("#n"): depth-first over
// the whole tree, so it follows any insertion. A sub-series already open above it is shown without its items.
// toLeaf: the tree item of a member found in membersById (the others are left out).
export function buildSeriesTree<Member, Leaf>(
	seriesId: string,
	items: SeriesItemRow[],
	seriesById: Map<string, SeriesRef>,
	membersById: Map<string, Member>,
	toLeaf: (member: Member, positionLabel: string | null, readingOrder: number) => Leaf,
) {
	let readingOrder = 0;
	function level(id: string, open: Set<string>): Array<Leaf | SeriesNode<Leaf>> {
		return itemsOf(id, items).flatMap((item): Array<Leaf | SeriesNode<Leaf>> => {
			if (item.memberId) {
				const member = membersById.get(item.memberId);
				return member ? [toLeaf(member, item.positionLabel, ++readingOrder)] : [];
			}
			const child = item.childSeriesId ? seriesById.get(item.childSeriesId) : undefined;
			if (!child) {
				return [];
			}
			const children = open.has(child.id) ? [] : level(child.id, new Set([...open, child.id]));
			return [{ kind: "series", positionLabel: item.positionLabel, series: child, items: children }];
		});
	}
	return level(seriesId, new Set([seriesId]));
}
