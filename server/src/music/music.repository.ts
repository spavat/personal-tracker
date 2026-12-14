import type { EntityKind } from "@personal-tracker/shared/entity";
import type { SaveAlbumBody, SaveListeningBody } from "@personal-tracker/shared/music";

import { Inject, Injectable } from "@nestjs/common";
import { and, desc, eq, exists, inArray, max, not, or, sql } from "drizzle-orm";

import { contains } from "../database/contains.query.js";
import { DRIZZLE } from "../database/database.tokens.js";
import { Drizzle } from "../database/drizzle.js";
import { createNode, hasLinks, moveNodeLinks, renameNode, type Tx } from "../database/node.query.js";
import { coreEntity, coreNode, musicAlbum, musicAlbumArtist, musicGenre, musicListening } from "../database/schema.js";
import { portraitUrl } from "../entities/entity.entity.js";
import { findDuplicateAlbums } from "./music.entity.js";

// An album with its genre and its artists, in order
const ALBUM_WITH = {
	genre: { with: { parent: true } },
	artists: { with: { entity: true }, orderBy: { order: "asc" } },
} as const;

type AlbumRow = typeof musicAlbum.$inferSelect & {
	genre: { name: string; parent: { name: string } | null } | null;
	artists: Array<{
		entityId: string;
		creditedAs: string | null;
		entity: { name: string; kind: EntityKind; pictureKey: string | null } | null;
	}>;
};
type ListeningRow = Pick<typeof musicListening.$inferSelect, "id" | "date" | "duration" | "contextTags" | "createdAt">;

// An album in the API shape. genreGroup (not in the API): the genre the stats count it in, its genre's parent or else
// its genre.
function toAlbum({ id, title, releaseDate, duration, compilation, genreId, genre, artists }: AlbumRow) {
	return {
		id,
		title,
		releaseDate,
		duration,
		compilation,
		genreId,
		genre: genre!.name,
		genreGroup: genre!.parent?.name ?? genre!.name,
		artists: artists.map(({ entityId, creditedAs, entity }) => ({
			entityId,
			creditedAs,
			name: entity!.name,
			kind: entity!.kind,
			picture: portraitUrl(entityId, entity!.pictureKey),
		})),
	};
}

// createdAt: not in the API, orders the calendar's items
function toListening({ id, date, duration, contextTags, createdAt }: ListeningRow) {
	return { id, date, duration, contextTags, createdAt };
}

// most recent first: by date, then the last created
const LISTENINGS_ORDER = { date: "desc", createdAt: "desc" } as const;

// Albums (a node each) and their listenings (core music), on Postgres. An album exists because it was listened to:
// it is created with its first listening and deleted with its last one.
@Injectable()
export class MusicRepository {
	constructor(@Inject(DRIZZLE) private readonly db: Drizzle) {}

	// The listenings of a period (or the latest ones), most recent first, each with its album
	async findAll({ from, to, limit }: { from?: string; to?: string; limit?: number } = {}) {
		const rows = await this.db.query.musicListening.findMany({
			where: { date: { ...(from && { gte: from }), ...(to && { lte: to }) } },
			orderBy: LISTENINGS_ORDER,
			...(limit && { limit }),
			with: { album: { with: ALBUM_WITH } },
		});
		return rows.map((row) => ({ ...toListening(row), album: toAlbum(row.album!) }));
	}

	async findById(id: string, db: Drizzle | Tx = this.db) {
		const row = await db.query.musicListening.findFirst({
			where: { id },
			with: { album: { with: ALBUM_WITH } },
		});
		return row && { ...toListening(row), album: toAlbum(row.album!) };
	}

	// The albums whose title or one of its artists matches, most recently listened first
	async searchAlbums(search?: string) {
		const matches = search
			? or(
					contains(musicAlbum.title, search),
					exists(
						this.db
							.select({ one: sql`1` })
							.from(musicAlbumArtist)
							.innerJoin(coreEntity, eq(coreEntity.id, musicAlbumArtist.entityId))
							.where(
								and(
									eq(musicAlbumArtist.albumId, musicAlbum.id),
									or(
										contains(coreEntity.name, search),
										contains(musicAlbumArtist.creditedAs, search),
									),
								),
							),
					),
				)
			: undefined;
		const ids = (
			await this.db
				.select({ id: musicAlbum.id })
				.from(musicAlbum)
				.innerJoin(musicListening, eq(musicListening.albumId, musicAlbum.id))
				.where(matches)
				.groupBy(musicAlbum.id)
				.orderBy(desc(max(musicListening.date)), desc(max(musicListening.createdAt)))
		).map(({ id }) => id);
		const albums = await this.db.query.musicAlbum.findMany({ where: { id: { in: ids } }, with: ALBUM_WITH });
		const byId = new Map(albums.map((album) => [album.id, toAlbum(album)]));
		return ids.map((id) => byId.get(id)!);
	}

	// The album and its listenings, most recent first; undefined for an unknown id
	async findAlbum(id: string, db: Drizzle | Tx = this.db) {
		const row = await db.query.musicAlbum.findFirst({
			where: { id },
			with: { ...ALBUM_WITH, listenings: { orderBy: LISTENINGS_ORDER } },
		});
		return row && { ...toAlbum(row), listenings: row.listenings.map(toListening) };
	}

	// A listening of an album already listened to, or of a new one created with it; undefined for an unknown album
	create(fields: SaveListeningBody, album: { albumId: string } | { album: SaveAlbumBody }) {
		return this.db.transaction(async (tx) => {
			let albumId: string;
			if ("albumId" in album) {
				const [existing] = await tx
					.select({ id: musicAlbum.id })
					.from(musicAlbum)
					.where(eq(musicAlbum.id, album.albumId));
				if (!existing) {
					return undefined;
				}
				albumId = existing.id;
			} else {
				albumId = await createNode(tx, { type: "album", label: album.album.title });
				await tx.insert(musicAlbum).values({ id: albumId, ...albumColumns(album.album) });
				await setArtists(tx, albumId, album.album.artists);
			}
			const [{ id }] = await tx
				.insert(musicListening)
				.values({ albumId, ...(await listeningColumns(tx, albumId, fields)) })
				.returning({ id: musicListening.id });
			return (await this.findById(id, tx))!;
		});
	}

	// undefined for an unknown id. Its album is not changed.
	update(id: string, fields: SaveListeningBody) {
		return this.db.transaction(async (tx) => {
			const [current] = await tx
				.select({ albumId: musicListening.albumId })
				.from(musicListening)
				.where(eq(musicListening.id, id));
			if (!current) {
				return undefined;
			}
			await tx
				.update(musicListening)
				.set(await listeningColumns(tx, current.albumId, fields))
				.where(eq(musicListening.id, id));
			return this.findById(id, tx);
		});
	}

	// false for an unknown id. The album is deleted with its last listening.
	delete(id: string) {
		return this.db.transaction(async (tx) => {
			const [deleted] = await tx
				.delete(musicListening)
				.where(eq(musicListening.id, id))
				.returning({ albumId: musicListening.albumId });
			if (!deleted) {
				return false;
			}
			await deleteIfEmpty(tx, deleted.albumId);
			return true;
		});
	}

	async genreExists(id: string) {
		const [genre] = await this.db.select({ id: musicGenre.id }).from(musicGenre).where(eq(musicGenre.id, id));
		return Boolean(genre);
	}

	async countEntities(ids: string[]) {
		const [{ count }] = await this.db
			.select({ count: sql<number>`count(*)::int` })
			.from(coreEntity)
			.where(inArray(coreEntity.id, ids));
		return count;
	}

	// The album's fields and artists (shared by its listenings); undefined for an unknown id
	updateAlbum(id: string, album: SaveAlbumBody) {
		return this.db.transaction(async (tx) => {
			const [updated] = await tx
				.update(musicAlbum)
				.set(albumColumns(album))
				.where(eq(musicAlbum.id, id))
				.returning({ id: musicAlbum.id });
			if (!updated) {
				return undefined;
			}
			await renameNode(tx, id, album.title);
			await tx.delete(musicAlbumArtist).where(eq(musicAlbumArtist.albumId, id));
			await setArtists(tx, id, album.artists);
			return this.findAlbum(id, tx);
		});
	}

	// The albums the entity is an artist of, with their listenings count and last listening, most recently listened
	// first
	async findEntityAlbums(entityId: string) {
		const listened = await this.db
			.select({
				id: musicAlbum.id,
				listeningsCount: sql<number>`count(*)::int`,
				lastListening: max(musicListening.date),
			})
			.from(musicAlbum)
			.innerJoin(musicAlbumArtist, eq(musicAlbumArtist.albumId, musicAlbum.id))
			.innerJoin(musicListening, eq(musicListening.albumId, musicAlbum.id))
			.where(eq(musicAlbumArtist.entityId, entityId))
			.groupBy(musicAlbum.id)
			.orderBy(desc(max(musicListening.date)));
		const albums = await this.db.query.musicAlbum.findMany({
			where: { id: { in: listened.map(({ id }) => id) } },
			with: ALBUM_WITH,
		});
		const byId = new Map(albums.map((album) => [album.id, toAlbum(album)]));
		return listened.map(({ id, listeningsCount, lastListening }) => ({
			...byId.get(id)!,
			listeningsCount,
			lastListening: lastListening!,
		}));
	}

	// Per entity (or only this one): the albums it is an artist of (the entity directory's counts)
	findEntityAlbumIds(entityId?: string) {
		return this.db
			.select({
				entityId: musicAlbumArtist.entityId,
				ids: sql<string[]>`array_agg(${musicAlbumArtist.albumId})::text[]`,
			})
			.from(musicAlbumArtist)
			.where(entityId ? eq(musicAlbumArtist.entityId, entityId) : undefined)
			.groupBy(musicAlbumArtist.entityId);
	}

	// An entity merge: the albums of `fromId` credit `toId` (once: an album crediting both keeps its credit of `toId`)
	async moveEntityCredits(tx: Tx, fromId: string, toId: string) {
		await tx
			.delete(musicAlbumArtist)
			.where(
				and(
					eq(musicAlbumArtist.entityId, fromId),
					inArray(
						musicAlbumArtist.albumId,
						tx
							.select({ albumId: musicAlbumArtist.albumId })
							.from(musicAlbumArtist)
							.where(eq(musicAlbumArtist.entityId, toId)),
					),
				),
			);
		await tx.update(musicAlbumArtist).set({ entityId: toId }).where(eq(musicAlbumArtist.entityId, fromId));
		await mergeDuplicateAlbums(tx, toId);
	}
}

// After an entity merge, the albums of `entityId` that are now the same one (`findDuplicateAlbums`) become one: the
// kept album takes the others' listenings and links, the others are deleted (their node, cascading to the album and its
// credits)
async function mergeDuplicateAlbums(tx: Tx, entityId: string) {
	const albums = await tx
		.select({
			id: musicAlbum.id,
			title: musicAlbum.title,
			artistIds: sql<string[]>`array_agg(${musicAlbumArtist.entityId})::text[]`,
			firstListening: sql<string>`(select min(${musicListening.date}) from ${musicListening} where ${musicListening.albumId} = ${musicAlbum.id})`,
		})
		.from(musicAlbum)
		.innerJoin(musicAlbumArtist, eq(musicAlbumArtist.albumId, musicAlbum.id))
		.where(
			inArray(
				musicAlbum.id,
				tx
					.select({ albumId: musicAlbumArtist.albumId })
					.from(musicAlbumArtist)
					.where(eq(musicAlbumArtist.entityId, entityId)),
			),
		)
		.groupBy(musicAlbum.id);
	for (const { keepId, removeIds } of findDuplicateAlbums(albums)) {
		await tx.update(musicListening).set({ albumId: keepId }).where(inArray(musicListening.albumId, removeIds));
		for (const removeId of removeIds) {
			await moveNodeLinks(tx, removeId, keepId);
		}
		await tx.delete(coreNode).where(inArray(coreNode.id, removeIds));
	}
}

function albumColumns({ title, releaseDate, duration, genreId, compilation }: SaveAlbumBody) {
	return { title, releaseDate, duration, genreId, compilation };
}

function setArtists(tx: Tx, albumId: string, artists: SaveAlbumBody["artists"]) {
	return tx
		.insert(musicAlbumArtist)
		.values(artists.map(({ entityId, creditedAs }, order) => ({ albumId, entityId, creditedAs, order })));
}

// A listening of the whole album has no duration of its own: a duration equal to the album's is not kept
async function listeningColumns(tx: Tx, albumId: string, { date, duration, contextTags }: SaveListeningBody) {
	const [album] = await tx
		.select({ duration: musicAlbum.duration })
		.from(musicAlbum)
		.where(eq(musicAlbum.id, albumId));
	return { date, contextTags, duration: duration === album?.duration ? null : duration };
}

// An album without listening is deleted (its node, cascading to its credits), unless it has a link
async function deleteIfEmpty(tx: Tx, albumId: string) {
	const [left] = await tx
		.select({ id: musicListening.id })
		.from(musicListening)
		.where(eq(musicListening.albumId, albumId))
		.limit(1);
	if (!left) {
		await tx.delete(coreNode).where(and(eq(coreNode.id, albumId), not(hasLinks(tx, coreNode.id))));
	}
}
