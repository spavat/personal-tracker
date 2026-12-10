import { Injectable, Logger } from "@nestjs/common";

import type { StoreGame } from "./connector.js";

import { type GameImageField, GameImagesStorage } from "../game-images.storage.js";
import { type SteamAppDetails, SteamStore } from "./steam-store.client.js";

// the names credited on a new game (found or created as entities by exact name) and its pictures (S3 keys)
export interface GameEnrichment {
	developers?: string[];
	publishers?: string[];
	capsule?: string;
	header?: string;
}

/**
 * Info of a store game from Steam (developer, publisher, pictures): the game's own app on Steam, or the Steam app
 * with exactly its name for a GOG / Epic game. The store's own info is the fallback (Epic's developer is often
 * the publisher). Failures are logged and leave the field out: they never block the sync.
 */
@Injectable()
export class GameEnricher {
	private readonly logger = new Logger(GameEnricher.name);

	constructor(
		private readonly steam: SteamStore,
		private readonly images: GameImagesStorage,
	) {}

	/** Steam app id of a GOG / Epic game: the Steam app with exactly its name. */
	async findSteamId(storeGame: StoreGame): Promise<string | undefined> {
		if (!storeGame.name) return undefined;
		try {
			return await this.steam.findAppId(storeGame.name);
		} catch (error) {
			this.logger.warn(`Steam search failed (${storeGame.storeGameId}): ${String(error)}`);
			return undefined;
		}
	}

	/** Developer, publisher and pictures of a new game; `steamId`: its Steam app, when known. */
	async forNewGame(gameId: string, storeGame: StoreGame, steamId?: string): Promise<GameEnrichment> {
		const details = steamId ? await this.details(steamId) : null;
		const names = (steam: string[] | undefined, store: string | undefined) =>
			steam?.length ? steam : store?.trim() ? [store.trim()] : [];
		return {
			developers: names(details?.developers, storeGame.developer),
			publishers: names(details?.publishers, storeGame.publisher),
			...(await this.pictures(gameId, details, storeGame)),
		};
	}

	/** The pictures an existing game lacks. */
	async missingPictures(
		game: { id: string; capsule?: string; header?: string },
		storeGame: StoreGame,
		steamId?: string,
	): Promise<GameEnrichment> {
		if (game.capsule && game.header) return {};
		const details = steamId ? await this.details(steamId) : null;
		const pictures = await this.pictures(game.id, details, storeGame);
		return {
			...(!game.capsule && pictures.capsule ? { capsule: pictures.capsule } : {}),
			...(!game.header && pictures.header ? { header: pictures.header } : {}),
		};
	}

	private async details(steamId: string) {
		try {
			return await this.steam.details(steamId);
		} catch (error) {
			this.logger.warn(`Steam store info failed (${steamId}): ${String(error)}`);
			return null;
		}
	}

	private async pictures(gameId: string, details: SteamAppDetails | null, storeGame: StoreGame) {
		const sources: Record<GameImageField, string | undefined> = {
			capsule: details?.capsule ?? storeGame.image,
			header: details?.header ?? storeGame.image,
		};
		const keys: Partial<Record<GameImageField, string>> = {};
		for (const field of ["capsule", "header"] as const) {
			const source = sources[field];
			if (!source) continue;
			try {
				keys[field] = await this.images.uploadFromSource(gameId, field, source);
			} catch (error) {
				this.logger.warn(`picture upload failed (${gameId} ${field} ${source}): ${String(error)}`);
			}
		}
		return keys;
	}
}
