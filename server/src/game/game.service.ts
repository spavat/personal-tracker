import type {
	GameListQuerystringRequestSchema,
	GamePlaySaveBodyRequestType,
	GameSaveBodyRequestType,
	PlayListQuerystringRequestSchema,
} from "@personal-tracker/shared/game";
import type { z } from "zod";

import { Injectable, Logger } from "@nestjs/common";
import { randomUUID } from "node:crypto";

import { ConflictError, NotFoundError } from "../common/errors.js";
import { isExternalIdTaken } from "../database/node.query.js";
import { GAME_IMAGE_FIELDS, type GameImageField, GameImagesStorage } from "./game-images.storage.js";
import { buildPlay, cleanStoreIds, sortPlaysDesc, toManualPlay, toReport, toTaxonomy } from "./game.entity.js";
import { type GameInput, GameRepository, type GameWithPlaysRecord } from "./game.repository.js";

export type GameListQuery = z.infer<typeof GameListQuerystringRequestSchema>;
export type PlayListQuery = z.infer<typeof PlayListQuerystringRequestSchema>;

@Injectable()
export class GameService {
	private readonly logger = new Logger(GameService.name);
	constructor(
		private readonly repo: GameRepository,
		private readonly images: GameImagesStorage,
	) {}

	async listGames({ sort, search }: GameListQuery) {
		this.logger.log("listGames");
		const [sortField, sortDirection] = sort ?? ["name", "asc"];
		const games = await this.repo.findAll({ search: search ?? "", sortField, sortDirection });
		return games.map((game) => this.images.resolveImages(game));
	}

	// the games crediting the entity, last played first
	async listEntityGames(entityId: string) {
		this.logger.log("listEntityGames");
		const games = await this.repo.findAll({
			search: "",
			sortField: "latestPlayDate",
			sortDirection: "desc",
			entityId,
		});
		return games.map((game) => this.images.resolveImages(game));
	}

	async listPlays({ from, to }: PlayListQuery) {
		this.logger.log("listPlays");
		const games = await this.repo.findPlaysInRange({ from, to });
		return games.map((game) => this.images.resolveImages(game));
	}

	async report({ from, to }: { from: string; to: string }) {
		this.logger.log("report");
		const games = await this.repo.findPlaysInRange({ from, to });
		return toReport(games.map((game) => this.images.resolveImages(game)));
	}

	async getTaxonomy() {
		this.logger.log("getTaxonomy");
		return toTaxonomy(await this.repo.findTaxonomies());
	}

	async getGame(id: string) {
		this.logger.log("getGame");
		return this.toView((await this.repo.findById(id)) ?? gameNotFound());
	}

	// the game, with an optional first play
	async create({ game, play }: GameSaveBodyRequestType) {
		this.logger.log("create");
		const id = randomUUID();
		await this.assertStoreIdsFree(game.storeIds);
		const input = await this.uploadPictures(id, game);
		const created = await this.repo.insert(id, input, play ? [buildPlay(play)] : []).catch(rethrowStoreIdTaken);
		return this.toView(created);
	}

	// the game's fields only: its plays have their own routes
	async update(id: string, { game }: GameSaveBodyRequestType) {
		this.logger.log("update");
		const current = (await this.repo.findById(id)) ?? gameNotFound();
		await this.assertStoreIdsFree(game.storeIds, id);
		const input = await this.uploadPictures(id, game, current);
		const updated = await this.repo.update(id, input).catch(rethrowStoreIdTaken);
		return this.toView(updated ?? gameNotFound());
	}

	async createPlay(gameId: string, fields: GamePlaySaveBodyRequestType) {
		this.logger.log("createPlay");
		const play = buildPlay(fields);
		if (!(await this.repo.pushPlay(gameId, play))) {
			gameNotFound();
		}
		return play;
	}

	async updatePlay(gameId: string, playId: string, fields: GamePlaySaveBodyRequestType) {
		this.logger.log("updatePlay");
		// a play edited by hand stops being replaced by the store sync
		return (await this.repo.updatePlay(gameId, playId, toManualPlay(fields))) ?? playNotFound();
	}

	async deletePlay(gameId: string, playId: string) {
		this.logger.log("deletePlay");
		if (!(await this.repo.deletePlay(gameId, playId))) {
			playNotFound();
		}
	}

	private toView({ plays, ...game }: GameWithPlaysRecord) {
		return { ...this.images.resolveImages(game), plays: plays.toSorted(sortPlaysDesc) };
	}

	// a store id names a single game (409 external_id_taken)
	private async assertStoreIdsFree(storeIds: GameSaveBodyRequestType["game"]["storeIds"], id?: string) {
		const taken = await this.repo.findTakenStoreId(cleanStoreIds(storeIds), id);
		if (taken) {
			throw new ConflictError("external_id_taken", "the store id is already on another game", taken);
		}
	}

	/**
	 * Pictures given as a URL (or data URI) are stored and replaced by their S3 key; one of our proxy URLs is the
	 * picture already stored. An empty field removes the picture.
	 */
	private async uploadPictures(
		gameId: string,
		game: GameSaveBodyRequestType["game"],
		current?: Partial<Record<GameImageField, string>> | null,
	): Promise<GameInput> {
		const result: GameInput = { ...game, storeIds: cleanStoreIds(game.storeIds) };
		for (const field of GAME_IMAGE_FIELDS) {
			const value = game[field];
			const key = !value
				? undefined
				: this.images.isOwnUrl(value)
					? current?.[field]
					: await this.images.uploadFromSource(gameId, field, value);
			if (key) result[field] = key;
			else delete result[field];
		}
		return result;
	}
}

function gameNotFound(): never {
	throw new NotFoundError("game");
}

function playNotFound(): never {
	throw new NotFoundError("play");
}

// a save that lost the race for a store id (checked free, then saved on another game first) answers as the check would
function rethrowStoreIdTaken(error: unknown): never {
	throw isExternalIdTaken(error)
		? new ConflictError("external_id_taken", "the store id was saved on another game meanwhile", {})
		: error;
}
