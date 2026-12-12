import type { PictureSuggestion } from "@personal-tracker/shared/entity";

import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as z from "zod";

import type { Env } from "../config/env.schema.js";

import { UpstreamError } from "../common/errors.js";

// TMDB's API v3 (https://developer.themoviedb.org/reference): a read access token as Bearer, kept out of the URLs
const API = "https://api.themoviedb.org/3";
const IMAGES = "https://image.tmdb.org/t/p";
const TIMEOUT_MS = 10_000;
const PEOPLE_LIMIT = 5;
const KNOWN_FOR_LIMIT = 3;
// the saved portrait (400 wide once processed), the tile's thumbnail
const PROFILE_SIZE = "h632";
const THUMBNAIL_SIZE = "w185";

const PersonSearchSchema = z.object({
	results: z.array(
		z.object({
			id: z.number(),
			name: z.string(),
			profile_path: z.string().nullable(),
			// a movie has a title, a series a name
			known_for: z.array(z.object({ title: z.string().optional(), name: z.string().optional() })).default([]),
		}),
	),
});

const imageUrl = (size: string, path: string) => `${IMAGES}/${size}${path}`;

/**
 * What any TMDB search needs, and one method per search. Only people for now (an entity's portrait); a movie/series
 * module would move it to its own module (see .scratch/entity-portrait-picker/spec.md).
 */
@Injectable()
export class TmdbClient {
	private readonly token: string;

	constructor(config: ConfigService<Env, true>) {
		this.token = config.get("TMDB_ACCESS_TOKEN", { infer: true });
	}

	/** The first people named like this who have a profile picture, with the titles they are known for */
	async searchPeople(name: string): Promise<PictureSuggestion[]> {
		const { results } = await this.get(
			"/search/person",
			{ query: name, language: "fr-FR", include_adult: "false" },
			PersonSearchSchema,
		);
		return results
			.flatMap(({ id, name, profile_path, known_for }) => {
				if (!profile_path) {
					return [];
				}
				const titles = known_for.flatMap((work) => work.title ?? work.name ?? []).slice(0, KNOWN_FOR_LIMIT);
				return [
					{
						id: String(id),
						name,
						detail: titles.join(", ") || null,
						picture: imageUrl(PROFILE_SIZE, profile_path),
						thumbnail: imageUrl(THUMBNAIL_SIZE, profile_path),
						link: `https://www.themoviedb.org/person/${id}`,
					},
				];
			})
			.slice(0, PEOPLE_LIMIT);
	}

	private async get<T>(path: string, params: Record<string, string>, schema: z.ZodType<T>): Promise<T> {
		if (!this.token) {
			throw new UpstreamError("upstream_unavailable", "tmdb: no TMDB_ACCESS_TOKEN", { service: "tmdb" });
		}
		let response: Response;
		try {
			response = await fetch(`${API}${path}?${new URLSearchParams(params)}`, {
				headers: { Authorization: `Bearer ${this.token}`, Accept: "application/json" },
				signal: AbortSignal.timeout(TIMEOUT_MS),
			});
		} catch (error) {
			throw new UpstreamError("upstream_unavailable", `tmdb unreachable: ${String(error)}`, { service: "tmdb" });
		}
		if (!response.ok) {
			throw new UpstreamError("upstream_unavailable", `tmdb answered ${response.status} (${path})`, {
				service: "tmdb",
				status: response.status,
			});
		}
		const parsed = schema.safeParse(await response.json().catch(() => undefined));
		if (!parsed.success) {
			throw new UpstreamError("upstream_unavailable", `tmdb answered an unexpected body (${path})`, {
				service: "tmdb",
				reason: "unexpected_body",
			});
		}
		return parsed.data;
	}
}
