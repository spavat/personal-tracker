import type { SaveGenreBody } from "@personal-tracker/shared/music";

import { Injectable, Logger } from "@nestjs/common";

import { BadRequestError, ConflictError, NotFoundError } from "../common/errors.js";
import { GenresRepository } from "./genres.repository.js";

@Injectable()
export class GenresService {
	private readonly logger = new Logger(GenresService.name);
	constructor(private readonly repo: GenresRepository) {}

	list() {
		this.logger.log("list");
		return this.repo.findAll();
	}

	async create(data: SaveGenreBody) {
		this.logger.log("create");
		await this.assertValid(undefined, data);
		return this.repo.create(data);
	}

	async update(id: string, data: SaveGenreBody) {
		this.logger.log("update");
		if (!(await this.repo.findById(id))) {
			notFound();
		}
		await this.assertValid(id, data);
		return (await this.repo.update(id, data)) ?? notFound();
	}

	// Refused while albums are classified in it; its children lose their parent
	async delete(id: string) {
		this.logger.log("delete");
		const genre = (await this.repo.findById(id)) ?? notFound();
		if (genre.albumsCount > 0) {
			throw new ConflictError("has_dependents", "the genre has albums", {
				resource: "genre",
				dependent: "albums",
				count: genre.albumsCount,
			});
		}
		if (!(await this.repo.delete(id))) {
			notFound();
		}
	}

	// A name used once (case ignored); two levels: the parent has no parent, a genre with children gets none
	private async assertValid(id: string | undefined, { name, parentId }: SaveGenreBody) {
		if (await this.repo.findByName(name, id)) {
			throw new ConflictError("genre.name_taken", `a genre is already named ${name}`);
		}
		if (!parentId) {
			return;
		}
		if (parentId === id) {
			throw new BadRequestError("cycle", "a genre can't be its own parent", { resource: "genre" });
		}
		const parent = await this.repo.findById(parentId);
		if (!parent) {
			throw new BadRequestError("invalid_reference", "unknown parent genre", { resource: "genre" });
		}
		if (parent.parentId || (id && (await this.repo.hasChildren(id)))) {
			throw new BadRequestError("genre.nested", "genres have two levels");
		}
	}
}

function notFound(): never {
	throw new NotFoundError("genre");
}
