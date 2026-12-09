import type { SaveGenreBody } from "@personal-tracker/shared/music";

import { Inject, Injectable } from "@nestjs/common";
import { and, asc, eq, ne, sql } from "drizzle-orm";

import { DRIZZLE } from "../database/database.tokens.js";
import { Drizzle } from "../database/drizzle.js";
import { musicAlbum, musicGenre } from "../database/schema.js";

const GENRE_COLUMNS = {
	id: musicGenre.id,
	name: musicGenre.name,
	parentId: musicGenre.parentId,
	albumsCount: sql<number>`(select count(*)::int from ${musicAlbum} where ${musicAlbum.genreId} = ${musicGenre.id})`,
};

// The music genres: a tree of two levels (a parent genre groups its children in the stats)
@Injectable()
export class GenresRepository {
	constructor(@Inject(DRIZZLE) private readonly db: Drizzle) {}

	findAll() {
		return this.db.select(GENRE_COLUMNS).from(musicGenre).orderBy(asc(musicGenre.name));
	}

	async findById(id: string) {
		const [genre] = await this.db.select(GENRE_COLUMNS).from(musicGenre).where(eq(musicGenre.id, id));
		return genre;
	}

	// The genre of this name (case ignored), but the one of this id
	async findByName(name: string, exceptId?: string): Promise<{ id: string } | undefined> {
		const [genre] = await this.db
			.select({ id: musicGenre.id })
			.from(musicGenre)
			.where(
				and(
					sql`lower(${musicGenre.name}) = lower(${name})`,
					exceptId ? ne(musicGenre.id, exceptId) : undefined,
				),
			);
		return genre;
	}

	async hasChildren(id: string) {
		const [child] = await this.db
			.select({ id: musicGenre.id })
			.from(musicGenre)
			.where(eq(musicGenre.parentId, id))
			.limit(1);
		return Boolean(child);
	}

	async create(genre: SaveGenreBody) {
		const [{ id }] = await this.db.insert(musicGenre).values(genre).returning({ id: musicGenre.id });
		return (await this.findById(id))!;
	}

	// undefined for an unknown id
	async update(id: string, genre: SaveGenreBody) {
		const [updated] = await this.db
			.update(musicGenre)
			.set(genre)
			.where(eq(musicGenre.id, id))
			.returning({ id: musicGenre.id });
		return updated && this.findById(id);
	}

	// Its children lose their parent. False for an unknown id.
	delete(id: string) {
		return this.db.transaction(async (tx) => {
			await tx.update(musicGenre).set({ parentId: null }).where(eq(musicGenre.parentId, id));
			const deleted = await tx.delete(musicGenre).where(eq(musicGenre.id, id)).returning({ id: musicGenre.id });
			return deleted.length > 0;
		});
	}
}
