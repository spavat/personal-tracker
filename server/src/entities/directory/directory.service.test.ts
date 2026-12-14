import { describe, expect, it, vi } from "vitest";

import type { BookRepository } from "../../book/book.repository.js";
import type { BroadcastRepository } from "../../broadcast/broadcast.repository.js";
import type { ComicRepository } from "../../comic/comic.repository.js";
import type { GameRepository } from "../../game/game.repository.js";
import type { MusicRepository } from "../../music/music.repository.js";
import type { ArtistsRepository } from "../../show/artists/artists.repository.js";
import type { EntitiesRepository, EntityFields } from "../entities.repository.js";
import type { PortraitStorage } from "../portrait.storage.js";

import { NotFoundError } from "../../common/errors.js";
import { DirectoryService } from "./directory.service.js";

const KEEP: EntityFields = {
	id: "keep",
	kind: "person",
	name: "Émile Zola",
	sortName: null,
	realName: null,
	pictureKey: "keep.avif",
	noPicture: false,
	urls: [],
	medium: null,
};
const REMOVE = {
	id: "remove",
	kind: "person" as const,
	name: "E. Zola",
	sortName: "Zola, E.",
	realName: null,
	pictureKey: "remove.avif",
	noPicture: false,
	urls: [],
	medium: null,
};

function build(entities: Record<string, EntityFields | undefined>) {
	const steps: string[] = [];
	const tx = { tx: true };
	const step = (name: string) => vi.fn(async () => void steps.push(name));
	const repo = {
		findById: vi.fn(async (id: string) => entities[id]),
		findExternalIds: vi.fn(async () => ({ deezer: "58707" })),
		findAll: vi.fn(async () => Object.values(entities).filter(Boolean)),
		runInTransaction: vi.fn(async (fn: (t: unknown) => Promise<unknown>) => fn(tx)),
		absorb: step("absorb"),
	};
	const artists = { moveEntityCredits: step("show"), countEntityCredits: vi.fn(async () => new Map()) };
	const books = { moveEntityCredits: step("books"), findEntityBookIds: vi.fn(async () => []) };
	const broadcast = {
		moveEntityCredits: step("broadcast"),
		findEntityCreditIds: vi.fn(async () => ({ programs: [], episodes: [] })),
	};
	const comics = { moveEntityCredits: step("comics"), findEntityWorkIds: vi.fn(async () => []) };
	const music = {
		moveEntityCredits: step("music"),
		findEntityAlbumIds: vi.fn(async () => [{ entityId: "keep", ids: ["al1", "al2"] }]),
	};
	const games = {
		moveEntityCredits: step("games"),
		findEntityGameIds: vi.fn(async () => [{ entityId: "keep", role: "developer", ids: ["g1"] }]),
	};
	const portraits = { deleteObject: vi.fn(async () => undefined) };
	const service = new DirectoryService(
		repo as unknown as EntitiesRepository,
		artists as unknown as ArtistsRepository,
		books as unknown as BookRepository,
		broadcast as unknown as BroadcastRepository,
		comics as unknown as ComicRepository,
		music as unknown as MusicRepository,
		games as unknown as GameRepository,
		portraits as unknown as PortraitStorage,
	);
	return { service, repo, artists, books, broadcast, music, games, portraits, steps, tx };
}

describe("DirectoryService.get", () => {
	it("gives the entity with its credit counts and its external ids", async () => {
		const { service, repo } = build({ keep: KEEP });
		expect(await service.get("keep", true)).toMatchObject({
			id: "keep",
			music: { albums: 2 },
			externalIds: { deezer: "58707" },
		});
		expect(repo.findExternalIds).toHaveBeenCalledWith("keep");
	});
});

describe("DirectoryService.merge", () => {
	it("moves every module's credits, then absorbs the secondary, in one transaction", async () => {
		const { service, repo, artists, music, games, steps, tx } = build({ keep: KEEP, remove: REMOVE });
		const merged = await service.merge({ keepId: "keep", removeId: "remove" });

		expect(steps).toEqual(["show", "books", "broadcast", "comics", "music", "games", "absorb"]);
		expect(artists.moveEntityCredits).toHaveBeenCalledWith(tx, "remove", "keep");
		// the album credits move too
		expect(music.moveEntityCredits).toHaveBeenCalledWith(tx, "remove", "keep");
		expect(games.moveEntityCredits).toHaveBeenCalledWith(tx, "remove", "keep");
		expect(repo.absorb).toHaveBeenCalledWith(tx, KEEP, REMOVE);
		// the merged entity's albums are counted
		expect(merged).toMatchObject({
			id: "keep",
			name: "Émile Zola",
			music: { albums: 2 },
			game: { games: 1, developer: 1 },
		});
		expect(music.findEntityAlbumIds).toHaveBeenCalledWith("keep");
	});

	it("deletes the secondary's portrait when the main one keeps its own", async () => {
		const { service, portraits } = build({ keep: KEEP, remove: REMOVE });
		await service.merge({ keepId: "keep", removeId: "remove" });
		expect(portraits.deleteObject).toHaveBeenCalledWith("remove.avif");
	});

	it("keeps the secondary's portrait when the main one has none (it takes it)", async () => {
		const { service, portraits } = build({ keep: { ...KEEP, pictureKey: null }, remove: REMOVE });
		await service.merge({ keepId: "keep", removeId: "remove" });
		expect(portraits.deleteObject).not.toHaveBeenCalled();
	});

	it("404s on an unknown entity, before changing anything", async () => {
		const { service, repo } = build({ keep: KEEP });
		await expect(service.merge({ keepId: "keep", removeId: "remove" })).rejects.toBeInstanceOf(NotFoundError);
		expect(repo.runInTransaction).not.toHaveBeenCalled();
	});
});
