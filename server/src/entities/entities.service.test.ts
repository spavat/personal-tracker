import { describe, expect, it, vi } from "vitest";

import type { DeezerClient } from "./deezer.client.js";
import type { DiscogsClient } from "./discogs.client.js";
import type { EntitiesRepository } from "./entities.repository.js";
import type { PortraitStorage } from "./portrait.storage.js";
import type { TmdbClient } from "./tmdb.client.js";
import type { WikidataClient } from "./wikidata.client.js";

import { ConflictError, NotFoundError, UpstreamError } from "../common/errors.js";
import { EntitiesService } from "./entities.service.js";

const ID = "0b9c1a2e-5d3f-4c8a-9e7b-1f2a3b4c5d6e";
const OLD_KEY = `personal-tracker/entity/${ID}.old.avif`;
const NEW_KEY = `personal-tracker/entity/${ID}.new.avif`;
const CARROLL = {
	kind: "person" as const,
	name: "Lewis Carroll",
	sortName: null,
	realName: null,
	urls: [],
	medium: null,
};

function build(current?: { pictureKey: string | null; noPicture?: boolean; kind?: "person" | "organization" }) {
	const stored = current && { id: ID, ...CARROLL, ...current };
	const repo = {
		findById: vi.fn().mockResolvedValue(stored),
		create: vi.fn((fields) => Promise.resolve(fields)),
		update: vi.fn((fields) => Promise.resolve(fields)),
		findTakenExternalId: vi.fn().mockResolvedValue(undefined),
		delete: vi.fn().mockResolvedValue(undefined),
	};
	const portraits = {
		isOwnUrl: (value: string) => value.startsWith("/images/entity/"),
		upload: vi.fn().mockResolvedValue(NEW_KEY),
		deleteObject: vi.fn().mockResolvedValue(undefined),
	};
	const deezer = { searchArtists: vi.fn().mockResolvedValue([]) };
	const discogs = { searchArtists: vi.fn().mockResolvedValue([]) };
	const tmdb = { searchPeople: vi.fn().mockResolvedValue([]) };
	const wikidata = { searchItems: vi.fn().mockResolvedValue([]) };
	const service = new EntitiesService(
		repo as unknown as EntitiesRepository,
		portraits as unknown as PortraitStorage,
		deezer as unknown as DeezerClient,
		discogs as unknown as DiscogsClient,
		tmdb as unknown as TmdbClient,
		wikidata as unknown as WikidataClient,
	);
	return { repo, portraits, deezer, discogs, tmdb, wikidata, service };
}

describe("EntitiesService.save", () => {
	it("creates an entity without portrait (the pickers)", async () => {
		const { repo, portraits, service } = build();
		const entity = await service.create(CARROLL);
		expect(repo.create).toHaveBeenCalledWith({
			...CARROLL,
			id: expect.any(String),
			pictureKey: null,
			noPicture: false,
		});
		expect(portraits.upload).not.toHaveBeenCalled();
		expect(entity).toMatchObject({ ...CARROLL, picture: null });
	});

	it("keeps the portrait when left out or sent back as the server's URL", async () => {
		for (const picture of [undefined, `/images/entity/${ID}?v=old`]) {
			const { repo, portraits, service } = build({ pictureKey: OLD_KEY });
			await service.update(ID, { ...CARROLL, picture });
			expect(repo.update).toHaveBeenCalledWith(expect.objectContaining({ pictureKey: OLD_KEY }));
			expect(portraits.upload).not.toHaveBeenCalled();
			expect(portraits.deleteObject).not.toHaveBeenCalled();
		}
	});

	it("replaces the portrait and deletes the former one", async () => {
		const { repo, portraits, service } = build({ pictureKey: OLD_KEY });
		const entity = await service.update(ID, { ...CARROLL, picture: "data:image/jpeg;base64,AAAA" });
		expect(portraits.upload).toHaveBeenCalledWith(ID, "data:image/jpeg;base64,AAAA");
		expect(repo.update).toHaveBeenCalledWith(expect.objectContaining({ pictureKey: NEW_KEY }));
		expect(portraits.deleteObject).toHaveBeenCalledWith(OLD_KEY);
		expect(entity?.picture).toBe(`/images/entity/${ID}?v=new`);
	});

	it("removes the portrait", async () => {
		const { repo, portraits, service } = build({ pictureKey: OLD_KEY });
		await service.update(ID, { ...CARROLL, picture: null });
		expect(repo.update).toHaveBeenCalledWith(expect.objectContaining({ pictureKey: null }));
		expect(portraits.deleteObject).toHaveBeenCalledWith(OLD_KEY);
	});

	it("marks an entity without portrait to be found, and keeps the mark when left out", async () => {
		const { repo, service } = build({ pictureKey: null });
		await service.update(ID, { ...CARROLL, noPicture: true });
		expect(repo.update).toHaveBeenCalledWith(expect.objectContaining({ noPicture: true }));

		const marked = build({ pictureKey: null, noPicture: true });
		await marked.service.update(ID, CARROLL);
		expect(marked.repo.update).toHaveBeenCalledWith(expect.objectContaining({ noPicture: true }));
	});

	it("drops the mark once the entity has a portrait", async () => {
		const { repo, service } = build({ pictureKey: null, noPicture: true });
		await service.update(ID, { ...CARROLL, picture: "https://example.com/carroll.jpg", noPicture: true });
		expect(repo.update).toHaveBeenCalledWith(expect.objectContaining({ pictureKey: NEW_KEY, noPicture: false }));
	});

	it("404s on an unknown entity, before uploading anything", async () => {
		const { repo, portraits, service } = build(undefined);
		await expect(service.update(ID, { ...CARROLL, picture: "https://example.com/p.jpg" })).rejects.toBeInstanceOf(
			NotFoundError,
		);
		expect(portraits.upload).not.toHaveBeenCalled();
		expect(repo.update).not.toHaveBeenCalled();
	});

	it("saves another kind: the repository moves the entity to it", async () => {
		const { repo, service } = build({ pictureKey: null, kind: "organization" });
		await service.update(ID, CARROLL);
		expect(repo.update).toHaveBeenCalledWith(expect.objectContaining({ id: ID, kind: "person" }));
	});
});

describe("EntitiesService external ids", () => {
	it("saves the external ids with the entity", async () => {
		const { repo, service } = build({ pictureKey: null });
		await service.update(ID, { ...CARROLL, externalIds: { deezer: "58707", wikidata: "Q55128479" } });
		expect(repo.findTakenExternalId).toHaveBeenCalledWith({ deezer: "58707", wikidata: "Q55128479" }, ID);
		expect(repo.update).toHaveBeenCalledWith(
			expect.objectContaining({ externalIds: { deezer: "58707", wikidata: "Q55128479" } }),
		);
	});

	it("409s on an id held by another entity, before uploading anything", async () => {
		const { repo, portraits, service } = build({ pictureKey: null });
		repo.findTakenExternalId.mockResolvedValue({ source: "deezer", externalId: "58707" });
		await expect(
			service.update(ID, { ...CARROLL, picture: "https://example.org/a.jpg", externalIds: { deezer: "58707" } }),
		).rejects.toBeInstanceOf(ConflictError);
		expect(portraits.upload).not.toHaveBeenCalled();
		expect(repo.update).not.toHaveBeenCalled();
	});

	it("409s on an id saved elsewhere meanwhile, and deletes the portrait just uploaded", async () => {
		const { repo, portraits, service } = build({ pictureKey: null });
		repo.update.mockRejectedValue(
			new Error("insert failed", { cause: { code: "23505", constraint: "external_id_source_external_id_key" } }),
		);
		await expect(
			service.update(ID, { ...CARROLL, picture: "https://example.org/a.jpg", externalIds: { deezer: "58707" } }),
		).rejects.toBeInstanceOf(ConflictError);
		expect(portraits.deleteObject).toHaveBeenCalledWith(NEW_KEY);
	});
});

describe("EntitiesService.delete", () => {
	it("deletes the entity, then its portrait", async () => {
		const { repo, portraits, service } = build({ pictureKey: OLD_KEY });
		await service.delete(ID);
		expect(repo.delete).toHaveBeenCalledWith(ID);
		expect(portraits.deleteObject).toHaveBeenCalledWith(OLD_KEY);
	});

	it("keeps the portrait when the database refuses the delete (the entity is still used)", async () => {
		const { repo, portraits, service } = build({ pictureKey: OLD_KEY });
		repo.delete.mockRejectedValue(new Error("Failed query"));
		await expect(service.delete(ID)).rejects.toThrow("Failed query");
		expect(portraits.deleteObject).not.toHaveBeenCalled();
	});

	it("404s on an unknown entity", async () => {
		const { repo, service } = build();
		await expect(service.delete(ID)).rejects.toBeInstanceOf(NotFoundError);
		expect(repo.delete).not.toHaveBeenCalled();
	});
});

describe("EntitiesService picture suggestions", () => {
	const DANAKIL = {
		id: "58707",
		name: "Danakil",
		detail: "1 fans",
		picture: "https://e/x.jpg",
		thumbnail: "https://e/t.jpg",
		link: "https://d/58707",
	};

	it("searches the source asked for the name given", async () => {
		const { deezer, wikidata, service } = build();
		deezer.searchArtists.mockResolvedValue([DANAKIL]);
		expect(await service.pictureSuggestions("deezer", "Danakil")).toEqual([DANAKIL]);
		expect(deezer.searchArtists).toHaveBeenCalledWith("Danakil");
		expect(wikidata.searchItems).not.toHaveBeenCalled();
	});

	it("searches the people on TMDB", async () => {
		const { tmdb, service } = build();
		await service.pictureSuggestions("tmdbPerson", "Isabelle Huppert");
		expect(tmdb.searchPeople).toHaveBeenCalledWith("Isabelle Huppert");
	});

	it("searches the artists on Discogs", async () => {
		const { discogs, service } = build();
		await service.pictureSuggestions("discogs", "Danakil");
		expect(discogs.searchArtists).toHaveBeenCalledWith("Danakil");
	});

	it("passes on the source's failure (502)", async () => {
		const { wikidata, service } = build();
		wikidata.searchItems.mockRejectedValue(
			new UpstreamError("upstream_unavailable", "down", { service: "wikidata" }),
		);
		await expect(service.pictureSuggestions("wikidata", "Danakil")).rejects.toBeInstanceOf(UpstreamError);
	});
});
