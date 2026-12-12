import type { PictureSuggestion } from "@personal-tracker/shared/entity";

import * as z from "zod";

import { UpstreamError } from "../common/errors.js";

// Wikidata's API (https://www.wikidata.org/w/api.php): anonymous JSON, a User-Agent is required
const API = "https://www.wikidata.org/w/api.php";
// no personal details: a generic name for the app
const USER_AGENT = "personal-tracker (entity pictures)";
const TIMEOUT_MS = 10_000;
// Wikimedia asks for one request at a time: the calls queue, a pause between two
const PAUSE_MS = 300;
// its search refuses frequent anonymous calls: once refused, no call for a while (retrying only got refused again)
const COOLDOWN_MS = 60_000;
const LIMIT = 7;
// the width Commons resizes the image to (the portrait is 400 wide), and the tile's
const IMAGE_WIDTH = 500;
const THUMBNAIL_WIDTH = 250;

const SearchSchema = z.object({
	search: z.array(z.object({ id: z.string(), label: z.string().optional(), description: z.string().optional() })),
});
// P18 = image: a file name on Commons
const ClaimsSchema = z.object({
	entities: z.record(
		z.string(),
		z.object({
			claims: z
				.object({
					P18: z.array(
						z.object({ mainsnak: z.object({ datavalue: z.object({ value: z.string() }).optional() }) }),
					),
				})
				.partial()
				.optional(),
		}),
	),
});

// an API error answers 200 with { error: { code } }; these codes are refusals like a 429
const ApiErrorSchema = z.object({ error: z.object({ code: z.string() }) });
const REFUSAL_CODES = new Set(["ratelimited", "maxlag", "cirrussearch-too-busy-error"]);

function refused(detail: string) {
	return new UpstreamError("upstream_unavailable", `wikidata refused: ${detail}`, {
		service: "wikidata",
		status: 429,
		reason: "rate_limited",
	});
}

export function commonsImageUrl(file: string, width = IMAGE_WIDTH) {
	return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=${width}`;
}

export class WikidataClient {
	// the end of the last call queued, its pause included
	private turn: Promise<void> = Promise.resolve();
	// no call before this time (ms), after a refusal
	private pausedUntil = 0;

	/** The first items named like this (French labels first) that have an image */
	async searchItems(name: string): Promise<PictureSuggestion[]> {
		const { search } = await this.get(
			{
				action: "wbsearchentities",
				search: name,
				language: "fr",
				uselang: "fr",
				type: "item",
				limit: String(LIMIT),
			},
			SearchSchema,
		);
		if (!search.length) {
			return [];
		}
		const { entities } = await this.get(
			{ action: "wbgetentities", ids: search.map(({ id }) => id).join("|"), props: "claims" },
			ClaimsSchema,
		);
		return search.flatMap(({ id, label, description }) => {
			const file = entities[id]?.claims?.P18?.[0]?.mainsnak.datavalue?.value;
			return file
				? [
						{
							id,
							name: label ?? id,
							detail: description ?? null,
							picture: commonsImageUrl(file),
							thumbnail: commonsImageUrl(file, THUMBNAIL_WIDTH),
							link: `https://www.wikidata.org/wiki/${id}`,
						},
					]
				: [];
		});
	}

	// one call at a time, PAUSE_MS after the previous one ends
	private async get<T>(params: Record<string, string>, schema: z.ZodType<T>): Promise<T> {
		const previous = this.turn;
		let release!: () => void;
		this.turn = new Promise((resolve) => (release = resolve));
		await previous;
		if (Date.now() < this.pausedUntil) {
			release();
			throw refused(`paused for ${Math.ceil((this.pausedUntil - Date.now()) / 1000)}s`);
		}
		try {
			return await this.request(params, schema);
		} catch (error) {
			if (error instanceof UpstreamError && error.params?.reason === "rate_limited") {
				this.pausedUntil = Date.now() + COOLDOWN_MS;
			}
			throw error;
		} finally {
			setTimeout(release, PAUSE_MS);
		}
	}

	private async request<T>(params: Record<string, string>, schema: z.ZodType<T>): Promise<T> {
		let response: Response;
		try {
			response = await fetch(`${API}?${new URLSearchParams({ ...params, format: "json" })}`, {
				headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
				signal: AbortSignal.timeout(TIMEOUT_MS),
			});
		} catch (error) {
			throw new UpstreamError("upstream_unavailable", `wikidata unreachable: ${String(error)}`, {
				service: "wikidata",
			});
		}
		if (response.status === 429) {
			throw refused(`429 (${params.action})`);
		}
		if (!response.ok) {
			throw new UpstreamError("upstream_unavailable", `wikidata answered ${response.status}`, {
				service: "wikidata",
				status: response.status,
			});
		}
		const body: unknown = await response.json().catch(() => undefined);
		const apiError = ApiErrorSchema.safeParse(body);
		if (apiError.success) {
			const { code } = apiError.data.error;
			if (REFUSAL_CODES.has(code)) {
				throw refused(`${code} (${params.action})`);
			}
			throw new UpstreamError("upstream_unavailable", `wikidata answered the error ${code} (${params.action})`, {
				service: "wikidata",
				reason: "unexpected_body",
			});
		}
		const parsed = schema.safeParse(body);
		if (!parsed.success) {
			throw new UpstreamError("upstream_unavailable", `wikidata answered an unexpected body (${params.action})`, {
				service: "wikidata",
				reason: "unexpected_body",
			});
		}
		return parsed.data;
	}
}
