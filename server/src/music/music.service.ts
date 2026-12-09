import type { CreateListeningBody, SaveAlbumBody, SaveListeningBody } from "@personal-tracker/shared/music";

import { Injectable, Logger } from "@nestjs/common";

import { BadRequestError, NotFoundError } from "../common/errors.js";
import { MusicRepository } from "./music.repository.js";

@Injectable()
export class MusicService {
	private readonly logger = new Logger(MusicService.name);
	constructor(private readonly repo: MusicRepository) {}

	list({ from, to }: { from?: string; to?: string }) {
		this.logger.log("list");
		return this.repo.findAll({ from, to });
	}

	async get(id: string) {
		this.logger.log("get");
		return (await this.repo.findById(id)) ?? notFound("listening");
	}

	async create({ albumId, album, ...fields }: CreateListeningBody) {
		this.logger.log("create");
		if (album) {
			await this.assertReferences(album);
			return (await this.repo.create(fields, { album }))!;
		}
		return (
			(await this.repo.create(fields, { albumId: albumId! })) ??
			badRequest("unknown album", { resource: "album" })
		);
	}

	async update(id: string, fields: SaveListeningBody) {
		this.logger.log("update");
		return (await this.repo.update(id, fields)) ?? notFound("listening");
	}

	async delete(id: string) {
		this.logger.log("delete");
		if (!(await this.repo.delete(id))) {
			notFound("listening");
		}
	}

	searchAlbums(search: string | undefined) {
		this.logger.log("searchAlbums");
		return this.repo.searchAlbums(search);
	}

	async getAlbum(id: string) {
		this.logger.log("getAlbum");
		return (await this.repo.findAlbum(id)) ?? notFound("album");
	}

	async updateAlbum(id: string, album: SaveAlbumBody) {
		this.logger.log("updateAlbum");
		await this.assertReferences(album);
		return (await this.repo.updateAlbum(id, album)) ?? notFound("album");
	}

	getEntityAlbums(entityId: string) {
		this.logger.log("getEntityAlbums");
		return this.repo.findEntityAlbums(entityId);
	}

	// The credited entities and the genre must exist
	private async assertReferences({ artists, genreId }: SaveAlbumBody) {
		const ids = artists.map(({ entityId }) => entityId);
		if ((await this.repo.countEntities(ids)) !== ids.length) {
			badRequest("unknown entity", { resource: "entity" });
		}
		if (!(await this.repo.genreExists(genreId))) {
			badRequest("unknown genre", { resource: "genre" });
		}
	}
}

function notFound(resource: "listening" | "album"): never {
	throw new NotFoundError(resource);
}

function badRequest(message: string, params: { resource: "album" | "entity" | "genre" }): never {
	throw new BadRequestError("invalid_reference", message, params);
}
