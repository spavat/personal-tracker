import {
	CreateWorkRequestSchema,
	type EntityWorksResponse,
	type ReportResponse,
	type SaveEditionRequest,
	SaveEditionRequestSchema,
	type SaveReadingRequest,
	SaveReadingRequestSchema,
	type SaveSeriesRequest,
	SaveSeriesRequestSchema,
	type Series,
	type SeriesDetails,
	type SaveWorkRequest,
	SaveWorkRequestSchema,
	type Work,
	type WorkOverview,
} from "@personal-tracker/shared/comic";
import { queryOptions } from "@tanstack/react-query";

import type { SortListConfig } from "../../hooks/use-sort-table";
import type { YearQueryConfig } from "../../hooks/use-year-changer";

import { fetchJson, saveJson, sendJson, withQuery } from "../../api-utils";
import { API_BASE_URL } from "../../config";

const WORKS_URL = `${API_BASE_URL}/comic/works`;

export async function getWorks({
	from,
	to,
	search,
	sortField,
	sortDirection,
	withReadings,
}: {
	from?: string;
	to?: string;
	search?: string;
	sortField?: string;
	sortDirection?: string;
	withReadings?: boolean;
} = {}) {
	return fetchJson<Array<WorkOverview>>(
		withQuery(WORKS_URL, {
			from,
			to,
			search,
			sort: sortField && sortDirection ? [sortField, sortDirection] : undefined,
			withReadings: withReadings || undefined,
		}),
	);
}
export const comicHistory: YearQueryConfig<Array<WorkOverview>> = {
	queryKey: ["comic", "works"],
	queryFn: (start: string, end: string) =>
		getWorks({ from: start, to: end, sortField: "lastReadingDate", sortDirection: "desc", withReadings: true }),
};
export const workListSort: SortListConfig<WorkOverview> = {
	sortOptions: { localKey: "comic_work_list", defaultField: "title", defaultDirection: "asc" },
	queryKey: ["comic", "works"],
	queryFn: (sortField: string, sortDirection: string) => getWorks({ sortField, sortDirection }),
};

export const workDetailsQuery = (id: string) =>
	queryOptions({
		queryKey: ["comic", "work", id],
		queryFn: () => fetchJson<Work>(`${WORKS_URL}/${id}`),
	});

// an update, or a new work with its optional first edition
export async function saveWork({
	id,
	work,
	edition,
}: {
	id?: string;
	work: SaveWorkRequest;
	edition?: SaveEditionRequest | null;
}): Promise<Work> {
	if (id) {
		return sendJson(`${WORKS_URL}/${id}`, "PUT", SaveWorkRequestSchema.parse(work));
	}
	return sendJson(WORKS_URL, "POST", CreateWorkRequestSchema.parse({ work, edition: edition ?? null }));
}

export async function saveEdition({
	id,
	editionId,
	edition,
}: {
	id: string;
	editionId?: string;
	edition: SaveEditionRequest;
}) {
	return saveJson(`${WORKS_URL}/${id}/editions`, editionId, SaveEditionRequestSchema.parse(edition));
}

export async function deleteEdition({ id, editionId }: { id: string; editionId: string }) {
	return sendJson(`${WORKS_URL}/${id}/editions/${editionId}`, "DELETE");
}

export async function saveReading({
	id,
	readingId,
	reading,
}: {
	id: string;
	readingId?: string;
	reading: SaveReadingRequest;
}) {
	return saveJson(`${WORKS_URL}/${id}/readings`, readingId, SaveReadingRequestSchema.parse(reading));
}

export async function deleteReading({ id, readingId }: { id: string; readingId: string }) {
	return sendJson(`${WORKS_URL}/${id}/readings/${readingId}`, "DELETE");
}

// every work, by title: the series form picks among them
export const allWorksQuery = () =>
	queryOptions({
		queryKey: ["comic", "works", "all"],
		queryFn: () => getWorks({ sortField: "title", sortDirection: "asc" }),
	});

const SERIES_URL = `${API_BASE_URL}/comic/series`;

export const seriesListQuery = () =>
	queryOptions({
		queryKey: ["comic", "series"],
		queryFn: () => fetchJson<Series[]>(SERIES_URL),
	});

export const seriesDetailsQuery = (id: string) =>
	queryOptions({
		queryKey: ["comic", "series", id],
		queryFn: () => fetchJson<SeriesDetails>(`${SERIES_URL}/${id}`),
	});

export async function saveSeries({ id, series }: { id?: string; series: SaveSeriesRequest }) {
	return saveJson<SeriesDetails>(SERIES_URL, id, SaveSeriesRequestSchema.parse(series));
}

export async function deleteSeries(id: string) {
	return sendJson(`${SERIES_URL}/${id}`, "DELETE");
}

// the works an entity is credited on, by role (the entity page)
export const entityWorksQuery = (entityId: string) =>
	queryOptions({
		queryKey: ["comic", "entities", entityId],
		queryFn: () => fetchJson<EntityWorksResponse>(`${API_BASE_URL}/comic/entities/${entityId}`),
	});

// the report of a whole year (the reports module's wrapped)
export const yearReportQuery = (year: string) =>
	queryOptions({
		queryKey: ["comic", "report", year],
		queryFn: () =>
			fetchJson<ReportResponse>(
				withQuery(`${API_BASE_URL}/comic/report`, { from: `${year}-01-01`, to: `${year}-12-31` }),
			),
	});
