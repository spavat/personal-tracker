import type { ConfigService } from "@nestjs/config";

import { afterEach, describe, expect, it, vi } from "vitest";

import type { Env } from "../config/env.schema.js";

import { DeezerClient } from "./deezer.client.js";
import { DiscogsClient } from "./discogs.client.js";
import { TmdbClient } from "./tmdb.client.js";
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
				detail: "10 fans",
				picture: "https://cdn-images.dzcdn.net/images/artist/abc/1000x1000-000000-80-0-0.jpg",
				thumbnail: "https://cdn-images.dzcdn.net/images/artist/abc/250x250-000000-80-0-0.jpg",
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

describe("TmdbClient", () => {
	const tmdb = (token = "token") => new TmdbClient({ get: () => token } as unknown as ConfigService<Env, true>);

	it("gives the people with a profile picture, their known works as detail, the token as Bearer", async () => {
		const fetch = answer({
			results: [
				{
					id: 1,
					name: "Isabelle Huppert",
					profile_path: "/abc.jpg",
					known_for: [
						{ title: "Elle" },
						{ name: "Dix pour cent" },
						{ title: "La Pianiste" },
						{ title: "Amour" },
					],
				},
				{ id: 2, name: "Isabelle H.", profile_path: null, known_for: [] },
				{ id: 3, name: "Isabelle Hupp", profile_path: "/def.jpg", known_for: [] },
			],
		});
		expect(await tmdb().searchPeople("Isabelle Huppert")).toEqual([
			{
				id: "1",
				name: "Isabelle Huppert",
				detail: "Elle, Dix pour cent, La Pianiste",
				picture: "https://image.tmdb.org/t/p/h632/abc.jpg",
				thumbnail: "https://image.tmdb.org/t/p/w185/abc.jpg",
				link: "https://www.themoviedb.org/person/1",
			},
			{
				id: "3",
				name: "Isabelle Hupp",
				detail: null,
				picture: "https://image.tmdb.org/t/p/h632/def.jpg",
				thumbnail: "https://image.tmdb.org/t/p/w185/def.jpg",
				link: "https://www.themoviedb.org/person/3",
			},
		]);
		const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
		expect(url).toContain("/search/person?query=Isabelle+Huppert");
		expect(url).not.toContain("token");
		expect(init.headers).toMatchObject({ Authorization: "Bearer token" });
	});

	it("fails without calling TMDB when no token is set", async () => {
		const fetch = answer();
		await expect(tmdb("").searchPeople("Isabelle Huppert")).rejects.toMatchObject({
			code: "upstream_unavailable",
			params: { service: "tmdb" },
		});
		expect(fetch).not.toHaveBeenCalled();
	});

	it("passes on TMDB's refusal (a wrong token: 401)", async () => {
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 401 })));
		await expect(tmdb().searchPeople("Isabelle Huppert")).rejects.toMatchObject({
			params: { service: "tmdb", status: 401 },
		});
	});
});

describe("DiscogsClient", () => {
	const discogs = (token = "token") => new DiscogsClient({ get: () => token } as unknown as ConfigService<Env, true>);

	it("gives the artists with an image, the token in the Authorization header", async () => {
		const fetch = answer({
			results: [
				{
					id: 1,
					title: "Danakil",
					thumb: "https://i.discogs.com/thumb.jpg",
					cover_image: "https://i.discogs.com/cover.jpg",
				},
				{
					id: 2,
					title: "Danakil (2)",
					thumb: "",
					cover_image: "https://st.discogs.com/images/spacer.gif",
				},
			],
		});
		expect(await discogs().searchArtists("Danakil")).toEqual([
			{
				id: "1",
				name: "Danakil",
				detail: null,
				picture: "https://i.discogs.com/cover.jpg",
				thumbnail: "https://i.discogs.com/thumb.jpg",
				link: "https://www.discogs.com/artist/1",
			},
		]);
		const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
		expect(url).toContain("/database/search?q=Danakil&type=artist");
		expect(url).not.toContain("token");
		expect(init.headers).toMatchObject({ Authorization: "Discogs token=token" });
	});

	it("fails without calling Discogs when no token is set", async () => {
		const fetch = answer();
		await expect(discogs("").searchArtists("Danakil")).rejects.toMatchObject({
			code: "upstream_unavailable",
			params: { service: "discogs" },
		});
		expect(fetch).not.toHaveBeenCalled();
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
				detail: "chanteuse française",
				picture: "https://commons.wikimedia.org/wiki/Special:FilePath/Clara%20Luciani%2002.jpg?width=500",
				thumbnail: "https://commons.wikimedia.org/wiki/Special:FilePath/Clara%20Luciani%2002.jpg?width=250",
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
