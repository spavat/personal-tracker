import type { Contributor, Edition, Reading, Work } from "@personal-tracker/shared/comic";

// The rows of the relational query of a work (ComicRepository.findById), as Drizzle gives them
type EntityRow = { id: string; name: string };
type CreditRow = { creditedAs: string | null; entity: EntityRow };
export type ReadingRow = Omit<Reading, "created"> & { createdAt: string };
type EditionRow = Omit<Edition, "translators" | "readings"> & {
	contributors: CreditRow[];
	readings: ReadingRow[];
};
type SeriesRow = { id: string; title: string };
export type WorkRow = Omit<Work, "contributors" | "editions" | "cover" | "series"> & {
	coverKey: string | null;
	// the series the work is directly in, each with the series holding it
	series: Array<{
		position: number;
		positionLabel: string | null;
		series: (SeriesRow & { parentItems: Array<{ series: SeriesRow | null }> }) | null;
	}>;
	contributors: Array<CreditRow & { role: Contributor["role"] }>;
	editions: EditionRow[];
};

const toCredit = ({ creditedAs, entity }: CreditRow) => ({ entityId: entity.id, name: entity.name, creditedAs });

export function toReading({ createdAt, ...reading }: ReadingRow): Reading {
	return { ...reading, created: createdAt };
}

const byTitle = (a: SeriesRow, b: SeriesRow) => a.title.localeCompare(b.title);

export function toWork({ contributors, editions, coverKey, series, ...work }: WorkRow): Work {
	return {
		...work,
		cover: coverUrl(work.id, coverKey),
		series: series
			.flatMap(({ position, positionLabel, series: item }) =>
				item
					? [
							{
								id: item.id,
								title: item.title,
								position,
								positionLabel,
								parents: item.parentItems
									.flatMap(({ series: parent }) =>
										parent ? [{ id: parent.id, title: parent.title }] : [],
									)
									.toSorted(byTitle),
							},
						]
					: [],
			)
			.toSorted(byTitle),
		contributors: contributors.map((credit) => ({ ...toCredit(credit), role: credit.role })),
		editions: editions.map(({ contributors: translators, readings, ...edition }) => ({
			...edition,
			translators: translators.map(toCredit),
			readings: readings.map(toReading),
		})),
	};
}

// The credits of each role in their order (`order` counts within the role); an entity listed twice in a role is
// credited once (the primary key is work + entity + role), with its first credited name
export function toContributorRows<T extends { entityId: string; role: string }>(contributors: T[]) {
	const seen = new Set<string>();
	const orders = new Map<string, number>();
	return contributors.flatMap((credit) => {
		const key = `${credit.role}|${credit.entityId}`;
		if (seen.has(key)) {
			return [];
		}
		seen.add(key);
		const order = orders.get(credit.role) ?? 0;
		orders.set(credit.role, order + 1);
		return [{ ...credit, order }];
	});
}

// Covers are stored as personal-tracker/comic/work/<workId>.<version>.avif and served through the images proxy;
// the version changes with each upload, so a replaced cover isn't served from the cache.
export const COVER_URL_PREFIX = "/images/comic/work/";

export function coverKey(workId: string, version: string) {
	return `personal-tracker/comic/work/${workId}.${version}.avif`;
}

export function coverUrl(workId: string, key: string | null) {
	return key ? `${COVER_URL_PREFIX}${workId}?v=${key.split(".").at(-2)}` : null;
}
