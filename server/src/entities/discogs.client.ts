import type { PictureSuggestion } from "@personal-tracker/shared/entity";

import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as z from "zod";

import type { Env } from "../config/env.schema.js";

import { UpstreamError } from "../common/errors.js";

// Discogs' API (https://www.discogs.com/developers): its search and its image URLs need a token, a User-Agent is required
const API = "https://api.discogs.com";
// no personal details: a generic name for the app
const USER_AGENT = "personal-tracker/1.0 (entity pictures)";
const TIMEOUT_MS = 10_000;
const LIMIT = 5;

const SearchSchema = z.object({
	results: z.array(z.object({ id: z.number(), title: z.string(), thumb: z.string(), cover_image: z.string() })),
});

// An artist without image has an empty thumb and a spacer.gif as cover
function hasImage({ thumb, cover_image }: { thumb: string; cover_image: string }) {
	return thumb !== "" && !cover_image.endsWith("spacer.gif");
}

@Injectable()
export class DiscogsClient {
	private readonly token: string;

	constructor(config: ConfigService<Env, true>) {
		this.token = config.get("DISCOGS_TOKEN", { infer: true });
	}

	/** The first artists named like this who have an image; Discogs numbers namesakes in the name ("John Smith (2)") */
	async searchArtists(name: string): Promise<PictureSuggestion[]> {
		if (!this.token) {
			throw new UpstreamError("upstream_unavailable", "discogs: no DISCOGS_TOKEN", { service: "discogs" });
		}
		const params = new URLSearchParams({ q: name, type: "artist", per_page: String(LIMIT) });
		let response: Response;
		try {
			response = await fetch(`${API}/database/search?${params}`, {
				headers: { Authorization: `Discogs token=${this.token}`, "User-Agent": USER_AGENT },
				signal: AbortSignal.timeout(TIMEOUT_MS),
			});
		} catch (error) {
			throw new UpstreamError("upstream_unavailable", `discogs unreachable: ${String(error)}`, {
				service: "discogs",
			});
		}
		if (!response.ok) {
			throw new UpstreamError("upstream_unavailable", `discogs answered ${response.status}`, {
				service: "discogs",
				status: response.status,
			});
		}
		const parsed = SearchSchema.safeParse(await response.json().catch(() => undefined));
		if (!parsed.success) {
			throw new UpstreamError("upstream_unavailable", "discogs answered an unexpected body", {
				service: "discogs",
				reason: "unexpected_body",
			});
		}
		return parsed.data.results.filter(hasImage).map((artist) => ({
			id: String(artist.id),
			name: artist.title,
			detail: null,
			picture: artist.cover_image,
			thumbnail: artist.thumb,
			link: `https://www.discogs.com/artist/${artist.id}`,
		}));
	}
}
