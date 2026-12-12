import type { EntityMergeBody } from "@personal-tracker/shared/entity";

import { Injectable, Logger } from "@nestjs/common";

import type { EntityFields } from "../entities.repository.js";

import { BookRepository } from "../../book/book.repository.js";
import { BroadcastRepository } from "../../broadcast/broadcast.repository.js";
import { ComicRepository } from "../../comic/comic.repository.js";
import { NotFoundError } from "../../common/errors.js";
import { GameRepository } from "../../game/game.repository.js";
import { MusicRepository } from "../../music/music.repository.js";
import { ArtistsRepository } from "../../show/artists/artists.repository.js";
import { EntitiesRepository } from "../entities.repository.js";
import { PortraitStorage } from "../portrait.storage.js";
import { hasCredits, sortDirectory, toDirectoryItems } from "./directory.entity.js";

@Injectable()
export class DirectoryService {
	private readonly logger = new Logger(DirectoryService.name);

	constructor(
		private readonly entities: EntitiesRepository,
		private readonly artists: ArtistsRepository,
		private readonly books: BookRepository,
		private readonly broadcast: BroadcastRepository,
		private readonly comics: ComicRepository,
		private readonly music: MusicRepository,
		private readonly games: GameRepository,
		private readonly portraits: PortraitStorage,
	) {}

	// a visitor only gets the entities with a visible credit. search: in the names.
	async list({ sort, search }: { sort?: string[]; search?: string }, isOwner: boolean) {
		this.logger.log("list");
		const [sortField, sortDirection] = sort ?? ["name", "asc"];
		const items = await this.withCounts(await this.entities.findAll({ search }));
		return sortDirectory(
			items.filter((item) => isOwner || hasCredits(item)),
			sortField,
			sortDirection,
		);
	}

	// 404 for an unknown entity, or one without visible credit for a visitor
	async get(id: string, isOwner: boolean) {
		this.logger.log("get");
		const [entity, externalIds] = await Promise.all([
			this.entities.findById(id),
			this.entities.findExternalIds(id),
		]);
		const [item] = entity ? await this.withCounts([entity], id) : [];
		if (!item || (!isOwner && !hasCredits(item))) {
			throw new NotFoundError("entity");
		}
		return { ...item, externalIds };
	}

	// The main entity gets every credit and link of the secondary one, its external ids, sort name, real name and portrait where
	// it has none; the secondary is deleted. 404 for an unknown entity. A book or broadcast contributor credit, a show
	// creative credit or an album credit the main entity already has is dropped; the show roles and model roles are all moved (two
	// roles of one entity on the same performance or model are two different roles).
	async merge({ keepId, removeId }: EntityMergeBody) {
		this.logger.log("merge");
		const [keep, remove] = await Promise.all([this.entities.findById(keepId), this.entities.findById(removeId)]);
		if (!keep || !remove) {
			throw new NotFoundError("entity");
		}
		await this.entities.runInTransaction(async (tx) => {
			await this.artists.moveEntityCredits(tx, removeId, keepId);
			await this.books.moveEntityCredits(tx, removeId, keepId);
			await this.broadcast.moveEntityCredits(tx, removeId, keepId);
			await this.comics.moveEntityCredits(tx, removeId, keepId);
			await this.music.moveEntityCredits(tx, removeId, keepId);
			await this.games.moveEntityCredits(tx, removeId, keepId);
			await this.entities.absorb(tx, keep, remove);
		});
		// the main entity kept its own portrait: the secondary's is left over
		if (keep.pictureKey && remove.pictureKey) {
			await this.deletePortrait(remove.pictureKey);
		}
		return this.get(keepId, true);
	}

	// A portrait left behind in S3 is harmless: its deletion never fails the merge
	private async deletePortrait(key: string) {
		try {
			await this.portraits.deleteObject(key);
		} catch (error) {
			this.logger.warn(`portrait not deleted (${key}): ${String(error)}`);
		}
	}

	// entityId: the entities are only this one (the credits are then only read for it)
	private async withCounts(entities: EntityFields[], entityId?: string) {
		const [show, books, comics, { programs, episodes }, albums, games] = await Promise.all([
			this.artists.countEntityCredits(entityId),
			this.books.findEntityBookIds(entityId),
			this.comics.findEntityWorkIds(entityId),
			this.broadcast.findEntityCreditIds(entityId),
			this.music.findEntityAlbumIds(entityId),
			this.games.findEntityGameIds(entityId),
		]);
		return toDirectoryItems(entities, { show, books, comics, programs, episodes, albums, games });
	}
}
