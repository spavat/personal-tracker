import {
	type ComicKind,
	type ComicStatus,
	type Contributor,
	type ContributorRole,
	type Demographic,
	type Edition,
	type EditionFormat,
	type Reading,
	type ReadingUnit,
	type UnitCounts,
} from "@personal-tracker/shared/comic";

import { languageName } from "../../utils";

export const KIND_LABELS: Record<ComicKind, string> = {
	manga: "Manga",
	comic: "Comics",
	bd: "BD",
	webtoon: "Webtoon",
};

export const DEMOGRAPHIC_LABELS: Record<Demographic, string> = {
	shonen: "Shōnen",
	seinen: "Seinen",
	shojo: "Shōjo",
	josei: "Josei",
	kodomo: "Kodomo",
};

export const STATUS_LABELS: Record<ComicStatus, string> = {
	"in-progress": "En cours",
	complete: "Terminé",
	abandoned: "Abandonné",
};

export const FORMAT_LABELS: Record<EditionFormat, string> = {
	print: "Papier",
	digital: "Numérique",
	scan: "Scan",
};

export const ROLE_LABELS: Record<ContributorRole, string> = {
	author: "Auteur·ice",
	writer: "Scénario",
	artist: "Dessin",
	colorist: "Couleurs",
};

export const UNIT_LABELS: Record<ReadingUnit, [one: string, many: string]> = {
	volume: ["volume", "volumes"],
	chapter: ["chapitre", "chapitres"],
	issue: ["numéro", "numéros"],
	episode: ["épisode", "épisodes"],
};

// the unit a new reading of a work of this kind gets
export const DEFAULT_UNIT: Record<ComicKind, ReadingUnit> = {
	manga: "volume",
	comic: "issue",
	bd: "volume",
	webtoon: "episode",
};

const UNIT_PREFIXES: Record<ReadingUnit, string> = {
	volume: "T",
	chapter: "C",
	issue: "#",
	episode: "Ép. ",
};

// the contributors of each role, in the roles' order
export function contributorsByRole(contributors: Array<Contributor>): Array<[ContributorRole, Contributor[]]> {
	return (Object.keys(ROLE_LABELS) as Array<ContributorRole>).flatMap((role) => {
		const credits = contributors.filter((c) => c.role === role);
		return credits.length ? [[role, credits] as [ContributorRole, Contributor[]]] : [];
	});
}

// "Perfect Edition · français · Glénat · Papier · MangaPlus"
export function editionLabel(edition: Pick<Edition, "name" | "language" | "publisher" | "format" | "platform">) {
	return [
		edition.name,
		languageName(edition.language),
		edition.publisher?.name,
		edition.format && FORMAT_LABELS[edition.format],
		edition.platform,
	]
		.filter(Boolean)
		.join(" · ");
}

// "T03", "C1180", "#12", "Ép. 5"; nothing before a one-shot
export function readingName(reading: Pick<Reading, "unit" | "number">) {
	return reading.number === "One-shot" ? reading.number : `${UNIT_PREFIXES[reading.unit]}${reading.number}`;
}

// "2 volumes 1 chapitre"
export function getReadingSummary(readings: Array<Pick<Reading, "unit">>): string {
	return (Object.keys(UNIT_LABELS) as Array<ReadingUnit>)
		.map((unit) => {
			const count = readings.filter((reading) => reading.unit === unit).length;
			return count ? `${count} ${UNIT_LABELS[unit][count > 1 ? 1 : 0]}` : "";
		})
		.filter(Boolean)
		.join(" ");
}

// "3 volumes · 40 chapitres", the units not read left out
export function formatUnitCounts(units: UnitCounts): string {
	return (Object.keys(UNIT_LABELS) as Array<ReadingUnit>)
		.filter((unit) => units[unit] > 0)
		.map((unit) => `${units[unit].toLocaleString("fr-FR")} ${UNIT_LABELS[unit][units[unit] > 1 ? 1 : 0]}`)
		.join(" · ");
}

type MergeableReading = Pick<Reading, "id" | "unit" | "number"> & Partial<Pick<Reading, "editionId" | "date">>;
export type MergedReading<T extends MergeableReading> = T & { count: number; lastReading: T };

// Runs of readings (same day, edition and unit) as one line: "01-05 (5)"; lastReading is the highest of the run
export function mergeReadings<T extends MergeableReading>(
	readings: Array<T>,
	{ sort }: { sort: "asc" | "desc" },
): Array<MergedReading<T>> {
	const runs: Array<Array<T>> = [];
	for (const reading of readings) {
		const run = runs.at(-1);
		if (
			run &&
			run[0].date === reading.date &&
			run[0].editionId === reading.editionId &&
			run[0].unit === reading.unit
		) {
			run.push(reading);
		} else {
			runs.push([reading]);
		}
	}
	return runs.map((run) => {
		const first = run[0];
		if (run.length === 1) {
			return { ...first, count: 1, lastReading: first };
		}
		const last = run[run.length - 1];
		const [low, high] = sort === "asc" ? [first, last] : [last, first];
		return {
			...first,
			number: `${low.number}-${high.number} (${run.length})`,
			count: run.length,
			lastReading: high,
		};
	});
}

// "09" → "10", "1180" → "1181", "One-shot" → "1"
export function getNextNumber(number: string): string {
	const current = parseInt(number, 10);
	const next = isNaN(current) ? 1 : current + 1;
	return current <= 9 ? next.toString().padStart(2, "0") : next.toString();
}
