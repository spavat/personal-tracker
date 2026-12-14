import type { ExternalIds } from "@personal-tracker/shared/common";
import type {
	EntityCompletionList,
	EntityKind,
	PictureSource,
	PictureSuggestion,
	SaveEntityBody,
} from "@personal-tracker/shared/entity";

import { Injectable, Logger } from "@nestjs/common";
import { randomUUID } from "node:crypto";

import { ConflictError, NotFoundError } from "../common/errors.js";
import { isExternalIdTaken } from "../database/node.query.js";
import { DeezerClient } from "./deezer.client.js";
import { DiscogsClient } from "./discogs.client.js";
import { EntitiesRepository } from "./entities.repository.js";
import { toEntityView } from "./entity.entity.js";
import { PortraitStorage } from "./portrait.storage.js";
import { TmdbClient } from "./tmdb.client.js";
import { WikidataClient } from "./wikidata.client.js";

@Injectable()
export class EntitiesService {
	private readonly logger = new Logger(EntitiesService.name);

	constructor(
		private readonly repo: EntitiesRepository,
		private readonly portraits: PortraitStorage,
		private readonly deezer: DeezerClient,
		private readonly discogs: DiscogsClient,
		private readonly tmdb: TmdbClient,
		private readonly wikidata: WikidataClient,
	) {}

	async list(query: { kind?: EntityKind; search?: string }) {
		this.logger.log("list");
		return (await this.repo.findAll(query)).map(toEntityView);
	}

	async completion(list: EntityCompletionList) {
		this.logger.log(`completion ${list}`);
		return (await this.repo.findForCompletion(list)).map(toEntityView);
	}

	// 502 when the source fails
	pictureSuggestions(source: PictureSource, name: string): Promise<PictureSuggestion[]> {
		this.logger.log(`${source} picture suggestions`);
		switch (source) {
			case "deezer":
				return this.deezer.searchArtists(name);
			case "discogs":
				return this.discogs.searchArtists(name);
			case "tmdbPerson":
				return this.tmdb.searchPeople(name);
			case "wikidata":
				return this.wikidata.searchItems(name);
		}
	}

	create(body: SaveEntityBody) {
		this.logger.log("create");
		return this.write(undefined, body);
	}

	// 404 for an unknown entity
	async update(id: string, body: SaveEntityBody) {
		this.logger.log("update");
		return (await this.write(id, body)) ?? notFound();
	}

	// 404 for an unknown entity, 409 has_dependents while a credit or a link uses it (the database refuses it)
	async delete(id: string) {
		this.logger.log("delete");
		const current = (await this.repo.findById(id)) ?? notFound();
		await this.repo.delete(id);
		if (current.pictureKey) {
			await this.deletePortrait(current.pictureKey);
		}
	}

	// undefined when updating an unknown entity. Another kind moves the entity to it, its credits kept.
	private async write(id: string | undefined, { picture, ...entity }: Omit<SaveEntityBody, "id">) {
		const current = id ? await this.repo.findById(id) : undefined;
		if (id && !current) {
			return undefined;
		}
		await this.assertExternalIdsFree(entity.externalIds, id);
		const entityId = id ?? randomUUID();

		// left out or the URL given by the server = unchanged, another source = new portrait, null = none
		let pictureKey = current?.pictureKey ?? null;
		if (picture === null) {
			pictureKey = null;
		} else if (picture && !this.portraits.isOwnUrl(picture)) {
			pictureKey = await this.portraits.upload(entityId, picture);
		}

		const noPicture = !pictureKey && (entity.noPicture ?? current?.noPicture ?? false);
		const fields = { ...entity, id: entityId, pictureKey, noPicture };
		let saved: Awaited<ReturnType<EntitiesRepository["update"]>>;
		try {
			saved = current ? await this.repo.update(fields) : await this.repo.create(fields);
		} catch (error) {
			if (pictureKey && pictureKey !== current?.pictureKey) {
				await this.deletePortrait(pictureKey);
			}
			throw externalIdTakenOr(error);
		}
		if (!saved) {
			if (pictureKey && pictureKey !== current?.pictureKey) {
				await this.deletePortrait(pictureKey);
			}
			return undefined;
		}
		// the former portrait was replaced or removed
		if (current?.pictureKey && current.pictureKey !== pictureKey) {
			await this.deletePortrait(current.pictureKey);
		}
		return toEntityView(saved);
	}

	// an outside id names a single entity (409 external_id_taken)
	private async assertExternalIdsFree(externalIds: ExternalIds | undefined, id?: string) {
		const taken = externalIds && (await this.repo.findTakenExternalId(externalIds, id));
		if (taken) {
			throw new ConflictError("external_id_taken", "the external id is already on another node", taken);
		}
	}

	// A portrait left behind in S3 is harmless: its deletion never fails the request
	private async deletePortrait(key: string) {
		try {
			await this.portraits.deleteObject(key);
		} catch (error) {
			this.logger.warn(`portrait not deleted (${key}): ${String(error)}`);
		}
	}
}

function notFound(): never {
	throw new NotFoundError("entity");
}

// a save that lost the race for an external id (checked free, then saved elsewhere first) answers as the check would
function externalIdTakenOr(error: unknown) {
	return isExternalIdTaken(error)
		? new ConflictError("external_id_taken", "the external id was saved on another node meanwhile", {})
		: error;
}
