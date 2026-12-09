import { afterEach, describe, expect, it, vi } from "vitest";

import { DeezerClient } from "./deezer.client.js";
import { WikidataClient } from "./wikidata.client.js";

function answer(...bodies: unknown[]) {
	const fetch = vi.fn();
	for (const body of bodies) {
		fetch.mockResolvedValueOnce(new Response(JSON.stringify(body), { status: 200 }));
	}
	vi.stubGlobal("fetch", fetch);
	return fetch;
}

afterEach(() => {
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

describe("DeezerClient", () => {
	const artist = (id: number, hash: string) => ({
		id,
		name: `Artist ${id}`,
		link: `https://www.deezer.com/artist/${id}`,
		picture_xl: `https://cdn-images.dzcdn.net/images/artist/${hash}/1000x1000-000000-80-0-0.jpg`,
		nb_fan: id * 10,
	});

	it("gives the artists with a picture of their own (not Deezer's placeholder)", async () => {
		answer({ data: [artist(1, "abc"), artist(2, "")] });
		expect(await new DeezerClient().searchArtists("Danakil")).toEqual([
			{
				id: "1",
				name: "Artist 1",
				picture: "https://cdn-images.dzcdn.net/images/artist/abc/1000x1000-000000-80-0-0.jpg",
				fans: 10,
				link: "https://www.deezer.com/artist/1",
			},
		]);
	});

	it("fails on Deezer's error body (answered with 200)", async () => {
		answer({ error: { type: "Exception", code: 4 } });
		await expect(new DeezerClient().searchArtists("Danakil")).rejects.toMatchObject({
			code: "upstream_unavailable",
		});
	});
});

describe("WikidataClient", () => {
	it("gives the items that have an image, the image served by Commons", async () => {
		const fetch = answer(
			{
				search: [
					{ id: "Q1", label: "Clara Luciani", description: "chanteuse française" },
					{ id: "Q2", label: "discographie de Clara Luciani" },
				],
			},
			{
				entities: {
					Q1: { claims: { P18: [{ mainsnak: { datavalue: { value: "Clara Luciani 02.jpg" } } }] } },
					Q2: { claims: {} },
				},
			},
		);
		expect(await new WikidataClient().searchItems("Clara Luciani")).toEqual([
			{
				id: "Q1",
				name: "Clara Luciani",
				description: "chanteuse française",
				picture: "https://commons.wikimedia.org/wiki/Special:FilePath/Clara%20Luciani%2002.jpg?width=500",
				link: "https://www.wikidata.org/wiki/Q1",
			},
		]);
		expect(String(fetch.mock.calls[1]?.[0])).toContain("ids=Q1%7CQ2");
	});

	it("doesn't read the claims when nothing is found", async () => {
		const fetch = answer({ search: [] });
		expect(await new WikidataClient().searchItems("Nobody")).toEqual([]);
		expect(fetch).toHaveBeenCalledTimes(1);
	});
});

describe("WikidataClient rate limits", () => {
	const NOTHING = { search: [] };

	it("queues the calls: one at a time, with a pause between two", async () => {
		vi.useFakeTimers();
		const fetch = answer(NOTHING, NOTHING);
		const client = new WikidataClient();
		const first = client.searchItems("A");
		const second = client.searchItems("B");
		await vi.advanceTimersByTimeAsync(0);
		expect(fetch).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(299);
		expect(fetch).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(1);
		expect(fetch).toHaveBeenCalledTimes(2);
		expect(await Promise.all([first, second])).toEqual([[], []]);
	});

	it("pauses a minute after a refusal (429): no call meanwhile", async () => {
		vi.useFakeTimers();
		const fetch = vi
			.fn()
			.mockResolvedValueOnce(new Response("", { status: 429 }))
			.mockResolvedValueOnce(new Response(JSON.stringify(NOTHING), { status: 200 }));
		vi.stubGlobal("fetch", fetch);
		const client = new WikidataClient();
		await expect(client.searchItems("A")).rejects.toMatchObject({ params: { reason: "rate_limited" } });
		await vi.advanceTimersByTimeAsync(30_000);
		await expect(client.searchItems("B")).rejects.toMatchObject({ params: { reason: "rate_limited" } });
		expect(fetch).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(30_000);
		expect(await client.searchItems("C")).toEqual([]);
		expect(fetch).toHaveBeenCalledTimes(2);
	});

	it("takes the search engine's busy error (answered with 200) as a refusal", async () => {
		answer({ error: { code: "cirrussearch-too-busy-error" } });
		await expect(new WikidataClient().searchItems("A")).rejects.toMatchObject({
			params: { service: "wikidata", status: 429, reason: "rate_limited" },
		});
	});

	it("fails without pausing on another API error", async () => {
		const fetch = answer({ error: { code: "badvalue" } }, NOTHING);
		const client = new WikidataClient();
		await expect(client.searchItems("A")).rejects.toThrow("wikidata answered the error badvalue");
		await new Promise((resolve) => setTimeout(resolve, 310));
		expect(await client.searchItems("B")).toEqual([]);
		expect(fetch).toHaveBeenCalledTimes(2);
	});
});
