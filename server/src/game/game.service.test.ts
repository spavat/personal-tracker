import { Test } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { NotFoundError } from "../common/errors.js";
import { GameImagesStorage } from "./game-images.storage.js";
import { GameRepository } from "./game.repository.js";
import { GameService } from "./game.service.js";

const GAME = "11111111-1111-4111-8111-111111111111";

describe("GameService", () => {
	let service: GameService;
	const repo = {
		findAll: vi.fn(),
		findPlaysInRange: vi.fn(),
		findById: vi.fn(),
		insert: vi.fn(),
		update: vi.fn(),
		pushPlay: vi.fn(),
		updatePlay: vi.fn(),
		deletePlay: vi.fn(),
		findTakenStoreId: vi.fn(),
	};
	const images = {
		isOwnUrl: (value: string) => value.startsWith("/images/game/"),
		uploadFromSource: vi.fn(),
		resolveImages: (game: object) => game,
	};

	beforeEach(async () => {
		vi.resetAllMocks();
		images.uploadFromSource.mockImplementation(async (id: string, field: string) => `key/${id}.${field}`);
		const ref = await Test.createTestingModule({
			providers: [
				GameService,
				{ provide: GameRepository, useValue: repo },
				{ provide: GameImagesStorage, useValue: images },
			],
		}).compile();
		service = ref.get(GameService);
	});

	it("listGames defaults the sort and normalises the search", async () => {
		repo.findAll.mockResolvedValue([]);
		await service.listGames({} as never);
		expect(repo.findAll).toHaveBeenCalledWith({ search: "", sortField: "name", sortDirection: "asc" });
	});

	describe("getGame", () => {
		it("sorts the plays most recent first", async () => {
			repo.findById.mockResolvedValue({
				id: GAME,
				plays: [{ date: "2024-01-01" }, { date: "2024-03-01" }],
			});

			const game = await service.getGame(GAME);

			expect(game.plays.map((p) => p.date)).toEqual(["2024-03-01", "2024-01-01"]);
		});

		it("rejects with NotFoundError for an unknown game", async () => {
			repo.findById.mockResolvedValue(null);
			await expect(service.getGame(GAME)).rejects.toBeInstanceOf(NotFoundError);
		});
	});

	describe("create / update", () => {
		it("inserts a new game with its pictures stored, its credits, filled store ids and first play", async () => {
			repo.insert.mockImplementation(async (id, game) => ({ ...game, id, plays: [] }));
			const credit = { entityId: GAME, role: "developer", creditedAs: null };
			await service.create({
				game: {
					name: "Celeste",
					status: null,
					contributors: [credit],
					storeIds: { steam: "504230", gog: "" },
					capsule: "https://cdn/c.jpg",
				},
				play: { date: "2026-11-01", duration: 30 },
			} as never);

			const [id, inserted, plays] = repo.insert.mock.calls[0];
			expect(images.uploadFromSource).toHaveBeenCalledWith(id, "capsule", "https://cdn/c.jpg");
			expect(inserted).toMatchObject({
				name: "Celeste",
				contributors: [credit],
				storeIds: { steam: "504230" },
				capsule: `key/${id}.capsule`,
			});
			expect(plays).toEqual([expect.objectContaining({ date: "2026-11-01", id: expect.any(String) })]);
		});

		it("refuses a store id already on another game (409), before storing a picture", async () => {
			repo.findTakenStoreId.mockResolvedValue({ source: "steam", externalId: "504230" });
			await expect(
				service.create({
					game: {
						name: "Celeste",
						status: null,
						contributors: [],
						storeIds: { steam: "504230" },
						capsule: "x",
					},
				} as never),
			).rejects.toMatchObject({ code: "external_id_taken", params: { source: "steam" } });
			expect(images.uploadFromSource).not.toHaveBeenCalled();
			expect(repo.insert).not.toHaveBeenCalled();
		});

		it("keeps a stored picture sent back with its proxy URL, and drops an emptied one", async () => {
			repo.findById.mockResolvedValue({ id: GAME, capsule: "stored/capsule.avif", header: "stored/header.avif" });
			repo.update.mockResolvedValue({ id: GAME, name: "Celeste", plays: [] });

			await service.update(GAME, {
				game: { name: "Celeste", capsule: `/images/game/${GAME}/capsule`, header: "" },
			} as never);

			expect(images.uploadFromSource).not.toHaveBeenCalled();
			const [, saved] = repo.update.mock.calls[0];
			expect(saved.capsule).toBe("stored/capsule.avif");
			expect(saved).not.toHaveProperty("header");
		});

		it("answers NotFoundError for an unknown game, before storing a picture", async () => {
			repo.findById.mockResolvedValue(null);
			await expect(
				service.update(GAME, { game: { name: "Celeste", capsule: "https://cdn/c.jpg" } } as never),
			).rejects.toBeInstanceOf(NotFoundError);
			expect(images.uploadFromSource).not.toHaveBeenCalled();
		});
	});

	describe("plays", () => {
		it("an edited synced play becomes a manual one", async () => {
			repo.updatePlay.mockResolvedValue({ id: "p1", date: "2026-11-01", auto: false });
			const play = await service.updatePlay(GAME, "p1", {
				date: "2026-11-01",
				duration: 40,
				auto: true,
			} as never);
			expect(repo.updatePlay).toHaveBeenCalledWith(GAME, "p1", expect.objectContaining({ auto: false }));
			expect(play).toMatchObject({ id: "p1" });
		});

		it("answers NotFoundError for an unknown play", async () => {
			repo.updatePlay.mockResolvedValue(null);
			await expect(service.updatePlay(GAME, "p1", { date: "2026-11-01" } as never)).rejects.toBeInstanceOf(
				NotFoundError,
			);
		});

		it("adds a play to an existing game", async () => {
			repo.pushPlay.mockResolvedValue(true);
			await service.createPlay(GAME, { date: "2026-11-01", duration: 40 } as never);
			expect(repo.pushPlay).toHaveBeenCalledWith(
				GAME,
				expect.objectContaining({ id: expect.any(String), duration: 40 }),
			);
		});
	});
});
