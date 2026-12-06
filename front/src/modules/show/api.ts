import {
	ArtistDetailsResponse,
	PerformanceView,
	PlaceDetailsResponse,
	PlaceListResponse,
	SavePlaceBodyRequestSchema,
	SaveModelBodyRequestSchema,
	ModelDetailsResponse,
	SaveWorkBodyRequestSchema,
	WorkDetailsResponse,
	SaveCastingBodyRequestSchema,
	PerformanceDetailsResponse,
	SpectacleDetailsResponse,
	SavePerformanceBodyRequestSchema,
	SaveSpectacleBodyRequestSchema,
	WorkListResponse,
	WorkGroupedListResponse,
	SpectacleGroupedListResponse,
	SearchResponse,
	SpectacleListResponse,
	SpectacleTagsResponse,
	GetReportResponse,
	SpectacleMedia,
	SpectacleMediaKind,
	UploadMediaBodyRequestSchema,
	UpdateMediaBodyRequestSchema,
	ReorderMediaBodyRequestSchema,
	SaveCreativesBodyRequest,
	SaveCreativesBodyRequestSchema,
} from "@personal-tracker/shared/show";
import { queryOptions } from "@tanstack/react-query";

import type { SortListConfig } from "../../hooks/use-sort-table";
import type { YearQueryConfig } from "../../hooks/use-year-changer";

import { fetchJson, saveJson, sendJson, withQuery } from "../../api-utils";
import { API_BASE_URL } from "../../config";

export async function search(search: string) {
	return fetchJson<SearchResponse>(withQuery(`${API_BASE_URL}/show/search`, { search }));
}

// WORKS
async function getWorks() {
	return fetchJson<WorkListResponse>(`${API_BASE_URL}/show/works/`);
}
export const worksQuery = () =>
	queryOptions({
		queryKey: ["shows", "works"],
		queryFn: () => getWorks(),
	});
async function getGroupedWorks(groupByYear: boolean) {
	return fetchJson<WorkGroupedListResponse>(
		withQuery(`${API_BASE_URL}/show/works/grouped`, { groupByYear: Boolean(groupByYear) }),
	);
}
export const groupedWorksQuery = (groupByYear: boolean) =>
	queryOptions({
		queryKey: ["shows", "works", groupByYear],
		queryFn: () => getGroupedWorks(groupByYear),
	});

// SPECTACLES
async function getSpectacles() {
	return fetchJson<SpectacleListResponse>(`${API_BASE_URL}/show/spectacles/`);
}
export const spectaclesQuery = () =>
	queryOptions({
		queryKey: ["shows", "spectacles"],
		queryFn: () => getSpectacles(),
	});
async function getGroupedSpectacles(groupByYear: boolean) {
	return fetchJson<SpectacleGroupedListResponse>(
		withQuery(`${API_BASE_URL}/show/spectacles/grouped`, { groupByYear: Boolean(groupByYear) }),
	);
}
export const groupedSpectaclesQuery = (groupByYear: boolean) =>
	queryOptions({
		queryKey: ["shows", "spectacles", groupByYear],
		queryFn: () => getGroupedSpectacles(groupByYear),
	});
async function getSpectacleDetails(id: string) {
	return fetchJson<SpectacleDetailsResponse>(`${API_BASE_URL}/show/spectacles/${id}`);
}
export const spectacleDetailsQuery = (id: string) =>
	queryOptions({
		queryKey: ["shows", "spectacles", id],
		queryFn: () => getSpectacleDetails(id),
	});
// the tags already used, for the spectacle form (under "shows": refreshed by a spectacle save)
export const spectacleTagsQuery = () =>
	queryOptions({
		queryKey: ["shows", "spectacle-tags"],
		queryFn: () => fetchJson<SpectacleTagsResponse>(`${API_BASE_URL}/show/tags`),
	});
export async function saveSpectacle(data: any) {
	const sentData = SaveSpectacleBodyRequestSchema.parse(data);
	return saveJson(`${API_BASE_URL}/show/spectacles`, data.id, sentData);
}
// replaces the whole creative team
export async function saveSpectacleCreatives(spectacleId: string, data: SaveCreativesBodyRequest) {
	const sentData = SaveCreativesBodyRequestSchema.parse(data);
	return sendJson(`${API_BASE_URL}/show/spectacles/${spectacleId}/creatives`, "PUT", sentData);
}

// PERFORMANCES
export async function getPerformances(from?: string, to?: string, direction?: "asc" | "desc") {
	return fetchJson<Array<PerformanceView>>(
		withQuery(`${API_BASE_URL}/show/performances/`, { from, to, sort: direction && ["date", direction] }),
	);
}
export const performancesQuery = () =>
	queryOptions({
		queryKey: ["shows", "performances"],
		queryFn: () => getPerformances(),
	});
export const performanceHistory: YearQueryConfig<Array<PerformanceView>> = {
	queryKey: ["shows", "performances"],
	queryFn: (from, to) => getPerformances(from, to, "desc"),
};
async function getPerformanceDetails(id: string) {
	return fetchJson<PerformanceDetailsResponse>(`${API_BASE_URL}/show/performances/${id}`);
}
export const performanceDetailsQuery = (id: string) =>
	queryOptions({
		queryKey: ["shows", "performances", id],
		queryFn: () => getPerformanceDetails(id),
	});

// ARTISTS
async function getArtistDetails(id: string, groupBySpectacle: boolean) {
	return fetchJson<ArtistDetailsResponse>(
		withQuery(`${API_BASE_URL}/show/artists/${id}`, { groupBySpectacle: Boolean(groupBySpectacle) }),
	);
}
export const artistDetailsQuery = (id: string, groupBySpectacle: boolean) =>
	queryOptions({
		queryKey: ["shows", "artists", id, groupBySpectacle],
		queryFn: () => getArtistDetails(id, groupBySpectacle),
	});

// PLACES
async function getPlaces(field: string, direction: string) {
	return fetchJson<Array<PlaceListResponse>>(withQuery(`${API_BASE_URL}/show/places/`, { sort: [field, direction] }));
}
// all places by name, for the place picker of the forms
export const placesQuery = () =>
	queryOptions({
		queryKey: ["shows", "places"],
		queryFn: () => getPlaces("name", "asc"),
	});
export const placeListSort: SortListConfig<PlaceListResponse> = {
	sortOptions: { localKey: "show_place_list", defaultField: "nbPerformances", defaultDirection: "desc" },
	queryKey: ["shows", "places"],
	queryFn: getPlaces,
};
async function getPlaceDetails(id: string, groupBySpectacle: boolean) {
	return fetchJson<PlaceDetailsResponse>(
		withQuery(`${API_BASE_URL}/show/places/${id}`, { groupBySpectacle: Boolean(groupBySpectacle) }),
	);
}
export const placeDetailsQuery = (id: string, groupBySpectacle: boolean) =>
	queryOptions({
		queryKey: ["shows", "places", id, groupBySpectacle],
		queryFn: () => getPlaceDetails(id, groupBySpectacle),
	});
export async function savePlace(data: any) {
	const sentData = SavePlaceBodyRequestSchema.parse(data);
	return saveJson(`${API_BASE_URL}/show/places`, data.id, sentData);
}
export async function deletePlace(id: string) {
	return sendJson(`${API_BASE_URL}/show/places/${id}`, "DELETE");
}

// MODEL
async function getModelDetails(id: string) {
	return fetchJson<ModelDetailsResponse>(`${API_BASE_URL}/show/models/${id}`);
}
export const modelDetailsQuery = (id: string) =>
	queryOptions({
		queryKey: ["shows", "models", id],
		queryFn: () => getModelDetails(id),
	});
export async function saveModel(data: any) {
	const sentData = SaveModelBodyRequestSchema.parse(data);
	return saveJson(`${API_BASE_URL}/show/models`, data.id, sentData);
}
export async function deleteModel(id: string) {
	return sendJson(`${API_BASE_URL}/show/models/${id}`, "DELETE");
}

// WORK
async function getWorkDetails(id: string) {
	return fetchJson<WorkDetailsResponse>(`${API_BASE_URL}/show/works/${id}`);
}
export const workDetailsQuery = (id: string) =>
	queryOptions({
		queryKey: ["shows", "works", id],
		queryFn: () => getWorkDetails(id),
	});
export async function saveWork(data: any) {
	const sentData = SaveWorkBodyRequestSchema.parse(data);
	return saveJson(`${API_BASE_URL}/show/works`, data.id, sentData);
}

// CASTING
export async function saveCasting(data: any) {
	const sentData = SaveCastingBodyRequestSchema.parse(data);
	return sendJson(`${API_BASE_URL}/show/performances/${data.performanceId}/casting`, "PUT", sentData);
}

// PERFORMANCES
export async function savePerformance({ id, data }: { id?: string; data: any }) {
	return saveJson(`${API_BASE_URL}/show/performances`, id, SavePerformanceBodyRequestSchema.parse(data));
}
export async function deletePerformance(id: string) {
	return sendJson(`${API_BASE_URL}/show/performances/${id}`, "DELETE");
}

// MEDIA
export type MediaOwner = { spectacleId: string };
function mediaOwnerUrl(owner: MediaOwner) {
	return `${API_BASE_URL}/show/media/spectacles/${owner.spectacleId}`;
}
export const spectacleMediaQuery = (spectacleId: string, kind?: SpectacleMediaKind) =>
	queryOptions({
		queryKey: ["shows", "media", "spectacles", spectacleId, kind],
		queryFn: () => fetchJson<Array<SpectacleMedia>>(withQuery(mediaOwnerUrl({ spectacleId }), { kind })),
	});
export async function uploadMedia(owner: MediaOwner, data: unknown) {
	return sendJson(mediaOwnerUrl(owner), "POST", UploadMediaBodyRequestSchema.parse(data));
}
export async function updateMedia(owner: MediaOwner, mediaId: string, data: unknown) {
	return sendJson(`${mediaOwnerUrl(owner)}/${mediaId}`, "PUT", UpdateMediaBodyRequestSchema.parse(data));
}
export async function reorderMedia(owner: MediaOwner, mediaIds: Array<string>) {
	return sendJson(`${mediaOwnerUrl(owner)}/order`, "PUT", ReorderMediaBodyRequestSchema.parse({ mediaIds }));
}
export async function deleteMedia(owner: MediaOwner, mediaId: string) {
	return sendJson(`${mediaOwnerUrl(owner)}/${mediaId}`, "DELETE");
}

// REPORT
export async function getReport(from: string, to: string) {
	return fetchJson<GetReportResponse>(withQuery(`${API_BASE_URL}/show/reports`, { from, to }));
}
export const yearReportQuery = (year: string) =>
	queryOptions({
		queryKey: ["performances", "report", year],
		queryFn: () => getReport(`${year}-01-01`, `${year}-12-31`),
	});
