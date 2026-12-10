import type { Entity } from "@personal-tracker/shared/entity";

import {
	type AlbumDetails,
	type CreateListeningBody,
	type EntityAlbum,
	ListResponseSchema,
	type MusicAlbum,
	type MusicGenre,
	type MusicListening,
	type SaveAlbumBody,
	type SaveGenreBody,
	type SaveListeningBody,
	MusicGenresResponse,
	DeleteParamsRequest,
	DeleteGenreParamsRequestSchema,
	SaveGenreRequestSchema,
	StatsResponse,
	GetReportResponse,
	FortnightStatsRespons,
} from "@personal-tracker/shared/music";
import { queryOptions } from "@tanstack/react-query";

import type { MonthQueryConfig } from "../../hooks/use-month-changer";
import type { YearQueryConfig } from "../../hooks/use-year-changer";

import { fetchJson, saveJson, sendJson, withQuery } from "../../api-utils";
import { API_BASE_URL } from "../../config";

export async function getYearOfMusic(from: string, to: string) {
	const data = await fetchJson(withQuery(`${API_BASE_URL}/music/listenings`, { from, to }));
	const parsedResponse = ListResponseSchema.safeParse(data);
	if (!parsedResponse.success) {
		console.error(parsedResponse.error);
		return [];
	}
	return parsedResponse.data;
}
export const listeningHistory: MonthQueryConfig<Awaited<ReturnType<typeof getYearOfMusic>>> = {
	queryKey: ["music", "listenings"],
	queryFn: getYearOfMusic,
};

// The albums whose title or one of its artists matches, most recently listened first
export async function searchAlbums(search: string) {
	return fetchJson<MusicAlbum[]>(withQuery(`${API_BASE_URL}/music/albums`, { search }));
}
export const albumsSearchQuery = (search: string) =>
	queryOptions({
		queryKey: ["music", "albums", "search", search],
		queryFn: () => searchAlbums(search),
	});

export const albumQuery = (id: string) =>
	queryOptions({
		queryKey: ["music", "albums", id],
		queryFn: () => fetchJson<AlbumDetails>(`${API_BASE_URL}/music/albums/${id}`),
	});

// The albums an entity is an artist of (its page)
export const entityAlbumsQuery = (entityId: string) =>
	queryOptions({
		queryKey: ["music", "entities", entityId],
		queryFn: () => fetchJson<EntityAlbum[]>(`${API_BASE_URL}/music/entities/${entityId}`),
	});

// Every entity, whatever its kind: an album's artist can be a person, a group, an organization, a work…
export const artistsQuery = () =>
	queryOptions({
		queryKey: ["entities", "all"],
		queryFn: () => fetchJson<Entity[]>(`${API_BASE_URL}/entities`),
	});

async function getListeningDetails(id: string) {
	return fetchJson<MusicListening>(`${API_BASE_URL}/music/listenings/${id}`);
}
export const listeningDetailsQuery = (id: string) =>
	queryOptions({
		queryKey: ["music", "listenings", id],
		queryFn: () => getListeningDetails(id),
	});

async function getGenres() {
	const data = await fetchJson(`${API_BASE_URL}/music/genres`);
	const parsedResponse = MusicGenresResponse.safeParse(data);
	if (!parsedResponse.success) {
		console.error(parsedResponse.error);
		return [];
	}
	return parsedResponse.data;
}
export const genresQuery = () =>
	queryOptions({
		queryKey: ["music", "genres"],
		queryFn: () => getGenres(),
	});

async function getStats(from: string, to: string) {
	return fetchJson<StatsResponse>(withQuery(`${API_BASE_URL}/music/stats`, { from, to }));
}
export const musicStats: YearQueryConfig<StatsResponse> = {
	queryKey: ["music", "stats"],
	queryFn: getStats,
};

export async function getFortnightStats() {
	return fetchJson<FortnightStatsRespons>(`${API_BASE_URL}/music/stats/fortnight`);
}

export async function getReport(from: string, to: string) {
	return fetchJson<GetReportResponse>(withQuery(`${API_BASE_URL}/music/reports`, { from, to }));
}

export const yearReportQuery = (year: string) =>
	queryOptions({
		queryKey: ["music", "report", year],
		queryFn: () => getReport(`${year}-01-01`, `${year}-12-31`),
	});

export async function createListening(body: CreateListeningBody) {
	return sendJson(`${API_BASE_URL}/music/listenings`, "POST", body);
}

export async function updateListening(id: string, body: SaveListeningBody) {
	return sendJson(`${API_BASE_URL}/music/listenings/${id}`, "PUT", body);
}

export async function updateAlbum(id: string, body: SaveAlbumBody) {
	return sendJson(`${API_BASE_URL}/music/albums/${id}`, "PUT", body);
}

export async function deleteItem(data: DeleteParamsRequest) {
	return sendJson(`${API_BASE_URL}/music/listenings/${data.id}`, "DELETE");
}

// A new genre when no id is given
export async function saveGenre({ id, ...data }: SaveGenreBody & { id?: string }) {
	return saveJson<MusicGenre>(`${API_BASE_URL}/music/genres`, id, SaveGenreRequestSchema.parse(data));
}

export async function deleteGenre(data: { id: string }) {
	const { id } = DeleteGenreParamsRequestSchema.parse(data);
	return sendJson(`${API_BASE_URL}/music/genres/${id}`, "DELETE");
}
