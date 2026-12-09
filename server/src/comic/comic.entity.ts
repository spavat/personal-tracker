import type {
	Contributor,
	Edition,
	Reading,
	ReadingUnit,
	ReportResponse,
	UnitCounts,
	Work,
} from "@personal-tracker/shared/comic";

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

// A reading of the period with its work and the language of its edition (ComicRepository.findReportReadings)
export type ReportReadingRow = Pick<Reading, "unit" | "date"> &
	Pick<Work, "kind" | "demographic" | "title" | "status"> & {
		workId: string;
		coverKey: string | null;
		language: string;
	};

// a reading in chapter-equivalents
export const UNIT_WEIGHTS: Record<ReadingUnit, number> = { volume: 10, chapter: 1, issue: 1, episode: 1 };

const noUnits = (): UnitCounts => ({ volume: 0, chapter: 0, issue: 0, episode: 0 });

const add = (weights: Map<string, number>, name: string, weight: number) =>
	weights.set(name, (weights.get(name) ?? 0) + weight);

// the weights as rounded percents of their total, the heaviest first
function toShares(weights: Map<string, number>) {
	const total = [...weights.values()].reduce((sum, weight) => sum + weight, 0);
	return [...weights]
		.map(([name, weight]) => ({ name, weight, percent: Math.round((weight / (total || 1)) * 100) }))
		.toSorted((a, b) => b.weight - a.weight || a.name.localeCompare(b.name));
}

// A year's wrapped: the readings counted by unit, and weighed by kind, demographic (manga), language and work
export function buildReport(readings: ReportReadingRow[]): ReportResponse {
	const units = noUnits();
	const days = new Set<string>();
	const byKind = new Map<string, number>();
	const byDemographic = new Map<string, number>();
	const byLanguage = new Map<string, number>();
	const works = new Map<
		string,
		ReportReadingRow & { weight: number; units: UnitCounts; languages: Map<string, number> }
	>();
	for (const reading of readings) {
		const weight = UNIT_WEIGHTS[reading.unit];
		units[reading.unit] += 1;
		days.add(reading.date);
		add(byKind, reading.kind, weight);
		if (reading.kind === "manga") {
			add(byDemographic, reading.demographic ?? "", weight);
		}
		add(byLanguage, reading.language, weight);
		const work = works.get(reading.workId) ?? { ...reading, weight: 0, units: noUnits(), languages: new Map() };
		work.weight += weight;
		work.units[reading.unit] += 1;
		add(work.languages, reading.language, weight);
		works.set(reading.workId, work);
	}
	return {
		summary: { units, works: works.size, days: days.size },
		kindDistribution: toShares(byKind),
		demographicDistribution: toShares(byDemographic),
		languageDistribution: toShares(byLanguage),
		works: [...works.values()]
			.map((work) => ({
				id: work.workId,
				title: work.title,
				kind: work.kind,
				cover: coverUrl(work.workId, work.coverKey),
				status: work.status,
				language: toShares(work.languages)[0].name,
				weight: work.weight,
				units: work.units,
			}))
			.toSorted((a, b) => b.weight - a.weight || a.title.localeCompare(b.title)),
	};
}
