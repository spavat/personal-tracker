import type { MusicGenre } from "@personal-tracker/shared/music";

import { Inject, Injectable } from "@nestjs/common";
import { and, asc, eq, inArray, isNull, notInArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import type { Tx } from "../database/node.query.js";

import { DRIZZLE } from "../database/database.tokens.js";
import { Drizzle } from "../database/drizzle.js";
import { musicAlbum, musicGenre } from "../database/schema.js";

type GroupFields = Omit<MusicGenre, "id">;

const child = alias(musicGenre, "child");
const sameName = (name: string) => sql`lower(${musicGenre.name}) = lower(${name})`;

// The genre groups (a main genre and the genres counted under it in the stats) on the music.genre tree, in the shape
// of the former Mongo groups until the genre page edits the tree itself (ticket 05 of .scratch/music-postgres):
// a group = a genre with children; its genres = its own name when albums use it, then its children by name.
@Injectable()
export class GenresRepository {
	constructor(@Inject(DRIZZLE) private readonly db: Drizzle) {}

	async findAll(db: Drizzle | Tx = this.db): Promise<MusicGenre[]> {
		const rows = await db
			.select({
				id: musicGenre.id,
				name: musicGenre.name,
				children: sql<string[]>`array_agg(${child.name} order by ${child.name})`,
				used: sql<boolean>`exists (select 1 from ${musicAlbum} where ${musicAlbum.genreId} = ${musicGenre.id})`,
			})
			.from(musicGenre)
			.innerJoin(child, eq(child.parentId, musicGenre.id))
			.where(isNull(musicGenre.parentId))
			.groupBy(musicGenre.id)
			.orderBy(asc(musicGenre.name));
		return rows.map(({ id, name, children, used }) => ({
			id,
			name,
			genres: used ? [name, ...children] : children,
		}));
	}

	create(group: GroupFields) {
		return this.db.transaction(async (tx) => {
			const parentId = await findOrCreate(tx, group.name);
			await tx.update(musicGenre).set({ parentId: null }).where(eq(musicGenre.id, parentId));
			await setChildren(tx, parentId, group);
			return (await findGroup(tx, this, parentId))!;
		});
	}

	// undefined for an unknown id. Renamed while its former name stays among its genres (a genre albums are
	// classified in): that genre is kept, under a new main genre of the new name.
	update(id: string, group: GroupFields) {
		return this.db.transaction(async (tx) => {
			const [current] = await tx.select({ name: musicGenre.name }).from(musicGenre).where(eq(musicGenre.id, id));
			if (!current) {
				return undefined;
			}
			let parentId = id;
			if (current.name.toLowerCase() !== group.name.toLowerCase()) {
				const keepsFormerName = group.genres.some(
					(genre) => genre.toLowerCase() === current.name.toLowerCase(),
				);
				if (keepsFormerName) {
					parentId = await findOrCreate(tx, group.name);
					await tx.update(musicGenre).set({ parentId: null }).where(eq(musicGenre.id, parentId));
					await tx.update(musicGenre).set({ parentId: null }).where(eq(musicGenre.parentId, id));
				} else {
					await tx.update(musicGenre).set({ name: group.name }).where(eq(musicGenre.id, id));
				}
			}
			await setChildren(tx, parentId, group);
			return findGroup(tx, this, parentId);
		});
	}

	// false for an unknown id. Its genres lose their group; the main genre itself stays as a genre when albums use it.
	delete(id: string) {
		return this.db.transaction(async (tx) => {
			const [current] = await tx.select({ id: musicGenre.id }).from(musicGenre).where(eq(musicGenre.id, id));
			if (!current) {
				return false;
			}
			await tx.update(musicGenre).set({ parentId: null }).where(eq(musicGenre.parentId, id));
			const [used] = await tx
				.select({ id: musicAlbum.id })
				.from(musicAlbum)
				.where(eq(musicAlbum.genreId, id))
				.limit(1);
			if (!used) {
				await tx.delete(musicGenre).where(eq(musicGenre.id, id));
			}
			return true;
		});
	}
}

async function findOrCreate(tx: Tx, name: string) {
	const [genre] = await tx.select({ id: musicGenre.id }).from(musicGenre).where(sameName(name));
	if (genre) {
		return genre.id;
	}
	const [created] = await tx.insert(musicGenre).values({ name }).returning({ id: musicGenre.id });
	return created.id;
}

// The group's genres (but its own name) under it, created when unknown; its former children not listed lose it
async function setChildren(tx: Tx, parentId: string, group: GroupFields) {
	const ids: string[] = [];
	for (const genre of group.genres) {
		if (genre.toLowerCase() !== group.name.toLowerCase()) {
			ids.push(await findOrCreate(tx, genre));
		}
	}
	await tx
		.update(musicGenre)
		.set({ parentId: null })
		.where(and(eq(musicGenre.parentId, parentId), ids.length ? notInArray(musicGenre.id, ids) : undefined));
	if (ids.length) {
		await tx.update(musicGenre).set({ parentId }).where(inArray(musicGenre.id, ids));
	}
}

// The group of this main genre, in the API shape; a main genre left without genres answers itself, without them
async function findGroup(tx: Tx, repo: GenresRepository, id: string) {
	const group = (await repo.findAll(tx)).find((genre) => genre.id === id);
	if (group) {
		return group;
	}
	const [genre] = await tx
		.select({ id: musicGenre.id, name: musicGenre.name })
		.from(musicGenre)
		.where(eq(musicGenre.id, id));
	return genre && { ...genre, genres: [] };
}
