import type { Reading, ReadingUnit, SaveReadingRequest, Work } from "@personal-tracker/shared/comic";

import { getCurrentOrPreviousDate } from "../../../utils";
import { DEFAULT_UNIT, getNextNumber } from "../utils";

export type ReadingFormData = {
	editionId: string;
	unit: ReadingUnit;
	number: string;
	title: string;
	date: string;
	tags: Array<{ value: string }>;
};

// the work's last reading: the latest day, the latest created that day
export function lastReading(work: Work): Reading | undefined {
	return work.editions
		.flatMap(({ readings }) => readings)
		.reduce<Reading | undefined>(
			(last, reading) =>
				!last || reading.date > last.date || (reading.date === last.date && reading.created > last.created)
					? reading
					: last,
			undefined,
		);
}

// a new reading follows the last one (same edition and unit, next number), else on the first edition
export function toReadingFormData(work: Work, reading?: Reading): ReadingFormData {
	if (reading) {
		return {
			editionId: reading.editionId,
			unit: reading.unit,
			number: reading.number,
			title: reading.title ?? "",
			date: reading.date,
			tags: reading.tags.map((value) => ({ value })),
		};
	}
	const last = lastReading(work);
	return {
		editionId: last?.editionId ?? work.editions[0]?.id ?? "",
		unit: last?.unit ?? DEFAULT_UNIT[work.kind],
		number: last ? getNextNumber(last.number) : "",
		title: "",
		date: getCurrentOrPreviousDate(),
		tags: [],
	};
}

export function toSaveReading(data: ReadingFormData): SaveReadingRequest {
	return {
		editionId: data.editionId,
		unit: data.unit,
		number: data.number.trim(),
		title: data.title.trim() || null,
		date: data.date,
		tags: data.tags.map(({ value }) => value),
	};
}
