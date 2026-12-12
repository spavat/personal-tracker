import type { PictureSuggestion } from "@personal-tracker/shared/entity";

import * as z from "zod";

import { UpstreamError } from "../common/errors.js";

// Deezer's public API (https://developers.deezer.com/api): anonymous JSON, no CORS (hence the server)
const API = "https://api.deezer.com";
const TIMEOUT_MS = 10_000;
const LIMIT = 5;
const fansFormat = new Intl.NumberFormat("fr", { notation: "compact" });

const ArtistSchema = z.object({
	id: z.number(),
	name: z.string(),
	link: z.url(),
	picture_xl: z.url(),
	nb_fan: z.number(),
});
// an error answers 200 with { error }: refused by this schema
const SearchSchema = z.object({ data: z.array(ArtistSchema) });

// An artist without picture has Deezer's placeholder, an empty hash: …/images/artist//1000x1000-….jpg
export function isPlaceholder(picture: string) {
	return picture.includes("/artist//");
}

// Deezer resizes on demand: a smaller thumbnail than the 1000px saved
function thumbnailOf(picture: string) {
	return picture.replace("/1000x1000-", "/250x250-");
}

export class DeezerClient {
	/** The first artists named like this, with a picture of their own */
	async searchArtists(name: string): Promise<PictureSuggestion[]> {
		const params = new URLSearchParams({ q: name, limit: String(LIMIT) });
		let response: Response;
		try {
			response = await fetch(`${API}/search/artist?${params}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
		} catch (error) {
			throw new UpstreamError("upstream_unavailable", `deezer unreachable: ${String(error)}`, {
				service: "deezer",
			});
		}
		if (!response.ok) {
			throw new UpstreamError("upstream_unavailable", `deezer answered ${response.status}`, {
				service: "deezer",
				status: response.status,
			});
		}
		const parsed = SearchSchema.safeParse(await response.json().catch(() => undefined));
		if (!parsed.success) {
			throw new UpstreamError("upstream_unavailable", "deezer answered an unexpected body", {
				service: "deezer",
				reason: "unexpected_body",
			});
		}
		return parsed.data.data
			.filter((artist) => !isPlaceholder(artist.picture_xl))
			.map((artist) => ({
				id: String(artist.id),
				name: artist.name,
				detail: `${fansFormat.format(artist.nb_fan)} fans`,
				picture: artist.picture_xl,
				thumbnail: thumbnailOf(artist.picture_xl),
				link: artist.link,
			}));
	}
}
