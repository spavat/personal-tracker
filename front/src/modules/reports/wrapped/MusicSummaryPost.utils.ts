import type { GetReportResponse } from "@personal-tracker/shared/music";

import type { Column } from "./ColumnBars";

// the last years of the wrapped year, one column each
const SINGLE_YEARS = 5;

// The time by release year: the last 5 years one by one ("2022" … "2026"), the older ones by decade ("60s", "10s"),
// the decade cut by the single years with its own years ("20-21"), the albums without a release date last ("?")
export function releaseYearColumns(releaseYears: GetReportResponse["releaseYears"], year: number): Column[] {
	const known = releaseYears.filter((item) => item.year !== null).map((item) => Number(item.year));
	if (known.length === 0) {
		return [];
	}
	const firstSingle = year - SINGLE_YEARS + 1;
	const columns = new Map<number, Column>();
	// every decade from the oldest one, the empty ones too: the gaps show
	for (let decade = Math.floor(Math.min(...known) / 10) * 10; decade < firstSingle; decade += 10) {
		const end = Math.min(decade + 9, firstSingle - 1);
		const label =
			end === decade + 9
				? `${String(decade).slice(2)}s`
				: end === decade
					? String(decade)
					: `${String(decade).slice(2)}-${String(end).slice(2)}`;
		columns.set(decade, { key: String(decade), label, value: 0 });
	}
	// an album from after the wrapped year (a wrong date) gets its own column
	for (let single = firstSingle; single <= Math.max(year, ...known); single++) {
		columns.set(single, { key: String(single), label: String(single), value: 0 });
	}

	let unknown = 0;
	for (const item of releaseYears) {
		if (item.year === null) {
			unknown += item.duration;
			continue;
		}
		const releaseYear = Number(item.year);
		columns.get(releaseYear >= firstSingle ? releaseYear : Math.floor(releaseYear / 10) * 10)!.value +=
			item.duration;
	}
	return [...columns.values(), ...(unknown > 0 ? [{ key: "unknown", label: "?", value: unknown }] : [])];
}
