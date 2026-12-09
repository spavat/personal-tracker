import type { MusicListening } from "@personal-tracker/shared/music";

import { Inject, Injectable } from "@nestjs/common";
import { and, between, desc, eq, exists, gte, lte, or, sql } from "drizzle-orm";

import { contains } from "../database/contains.query.js";
import { DRIZZLE } from "../database/database.tokens.js";
import { Drizzle } from "../database/drizzle.js";
import { createEntity, createNode, renameNode, type Tx } from "../database/node.query.js";
import { coreEntity, coreNode, musicAlbum, musicAlbumArtist, musicGenre, musicListening } from "../database/schema.js";

// A listening as sent by the form: its album's fields with it (see MusicRepository.create)
export type ListeningFields = Omit<MusicListening, "id">;

// the album's artists, as printed on it, in order
const ALBUM_ARTISTS = sql<string[]>`(
	select coalesce(array_agg(coalesce(${musicAlbumArtist.creditedAs}, ${coreEntity.name}) order by ${musicAlbumArtist.order}), '{}')
	from ${musicAlbumArtist} join ${coreEntity} on ${coreEntity.id} = ${musicAlbumArtist.entityId}
	where ${musicAlbumArtist.albumId} = ${musicAlbum.id}
)`;

// A listening in the API shape: its album's fields with it, its duration the album's when it has none
const LISTENING_COLUMNS = {
	id: musicListening.id,
	listeningDate: musicListening.date,
	artist: ALBUM_ARTISTS,
	album: musicAlbum.title,
	releaseDate: sql<string>`coalesce(${musicAlbum.releaseDate}, '')`,
	duration: sql<number>`coalesce(${musicListening.duration}, ${musicAlbum.duration})`,
	genre: musicGenre.name,
	contextTags: musicListening.contextTags,
	compilation: musicAlbum.compilation,
	createdAt: musicListening.createdAt,
};

// most recent first: by date, then the last created
const LISTENINGS_ORDER = [desc(musicListening.date), desc(musicListening.createdAt)];

// an existing entity named like an artist: the first kind of this list wins
const KIND_PRIORITY = sql`array_position(array['person', 'group', 'organization', 'work', 'unknown']::core.entity_kind[], ${coreEntity.kind})`;

// Listenings of an album (core music), on Postgres. Albums aren't edited on their own yet: a listening carries its
// album's fields, and its writes find or create the album (ticket 03 of .scratch/music-postgres).
@Injectable()
export class MusicRepository {
	constructor(@Inject(DRIZZLE) private readonly db: Drizzle) {}

	private selectListenings(db: Drizzle | Tx = this.db) {
		return db
			.select(LISTENING_COLUMNS)
			.from(musicListening)
			.innerJoin(musicAlbum, eq(musicAlbum.id, musicListening.albumId))
			.innerJoin(musicGenre, eq(musicGenre.id, musicAlbum.genreId))
			.$dynamic();
	}

	findAll({ from, to, limit }: { from?: string; to?: string; limit?: number } = {}) {
		const period =
			from && to
				? between(musicListening.date, from, to)
				: and(from ? gte(musicListening.date, from) : undefined, to ? lte(musicListening.date, to) : undefined);
		const query = this.selectListenings()
			.where(period)
			.orderBy(...LISTENINGS_ORDER);
		return limit ? query.limit(limit) : query;
	}

	// The most recent listening of each album whose title or one of its artists matches (the add form's suggestions)
	async searchListenings(search?: string) {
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
		const latest = await this.db
			.selectDistinctOn([musicAlbum.id], LISTENING_COLUMNS)
			.from(musicListening)
			.innerJoin(musicAlbum, eq(musicAlbum.id, musicListening.albumId))
			.innerJoin(musicGenre, eq(musicGenre.id, musicAlbum.genreId))
			.where(matches)
			.orderBy(musicAlbum.id, ...LISTENINGS_ORDER);
		return latest.toSorted(
			(a, b) => b.listeningDate.localeCompare(a.listeningDate) || b.createdAt.localeCompare(a.createdAt),
		);
	}

	async findById(id: string, db: Drizzle | Tx = this.db) {
		const [listening] = await this.selectListenings(db).where(eq(musicListening.id, id));
		return listening;
	}

	create(fields: ListeningFields) {
		return this.db.transaction(async (tx) => {
			const [{ id }] = await tx
				.insert(musicListening)
				.values({ albumId: await this.saveAlbum(tx, fields), ...listeningColumns(fields) })
				.returning({ id: musicListening.id });
			await this.setDuration(tx, id, fields.duration);
			return (await this.findById(id, tx))!;
		});
	}

	// undefined for an unknown id. The listening moves to the album of its new artists and title; the album it leaves
	// is deleted when it has no listening left.
	update(id: string, fields: ListeningFields) {
		return this.db.transaction(async (tx) => {
			const [current] = await tx
				.select({ albumId: musicListening.albumId })
				.from(musicListening)
				.where(eq(musicListening.id, id));
			if (!current) {
				return undefined;
			}
			const albumId = await this.saveAlbum(tx, fields);
			await tx
				.update(musicListening)
				.set({ albumId, ...listeningColumns(fields) })
				.where(eq(musicListening.id, id));
			await this.setDuration(tx, id, fields.duration);
			if (current.albumId !== albumId) {
				await deleteIfEmpty(tx, current.albumId);
			}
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

	// The album of these artists (in order) and this title, created when there is none; its release date, genre and
	// compilation flag become the listening's (as the most recent listening's are kept by the migration)
	private async saveAlbum(tx: Tx, fields: ListeningFields) {
		const genreId = await findOrCreateGenre(tx, fields.genre);
		const entityIds = await resolveArtists(tx, fields.artist);
		const albumFields = {
			title: fields.album,
			releaseDate: fields.releaseDate || null,
			genreId,
			compilation: fields.compilation ?? false,
		};

		const [existing] = await tx
			.select({ id: musicAlbum.id })
			.from(musicAlbum)
			.where(
				and(
					eq(musicAlbum.title, fields.album),
					sql`(select coalesce(array_agg(${musicAlbumArtist.entityId} order by ${musicAlbumArtist.order}), '{}')
						from ${musicAlbumArtist} where ${musicAlbumArtist.albumId} = ${musicAlbum.id})
						= ${sql`array[${sql.join(
							entityIds.map((entityId) => sql`${entityId}`),
							sql`, `,
						)}]::uuid[]`}`,
				),
			)
			.limit(1);
		if (existing) {
			await tx.update(musicAlbum).set(albumFields).where(eq(musicAlbum.id, existing.id));
			await renameNode(tx, existing.id, fields.album);
			return existing.id;
		}

		const albumId = await createNode(tx, { type: "album", label: fields.album });
		await tx.insert(musicAlbum).values({ id: albumId, duration: fields.duration, ...albumFields });
		await tx.insert(musicAlbumArtist).values(entityIds.map((entityId, order) => ({ albumId, entityId, order })));
		return albumId;
	}

	// A listening of the whole album has no duration of its own. The only listening of an album sets the album's
	// duration; another one keeps its own when it differs (a partial listening).
	private async setDuration(tx: Tx, id: string, duration: number) {
		const [{ albumId, albumDuration, others }] = await tx
			.select({
				albumId: musicListening.albumId,
				albumDuration: musicAlbum.duration,
				others: sql<number>`(select count(*)::int from ${musicListening} other
					where other.album_id = ${musicListening.albumId} and other.id <> ${musicListening.id})`,
			})
			.from(musicListening)
			.innerJoin(musicAlbum, eq(musicAlbum.id, musicListening.albumId))
			.where(eq(musicListening.id, id));
		if (!others) {
			await tx.update(musicAlbum).set({ duration }).where(eq(musicAlbum.id, albumId));
		}
		await tx
			.update(musicListening)
			.set({ duration: !others || duration === albumDuration ? null : duration })
			.where(eq(musicListening.id, id));
	}
}

function listeningColumns(fields: ListeningFields) {
	return { date: fields.listeningDate, contextTags: fields.contextTags ?? [] };
}

// The genre of this name (case ignored), created without group when there is none
async function findOrCreateGenre(tx: Tx, name: string) {
	const [genre] = await tx
		.select({ id: musicGenre.id })
		.from(musicGenre)
		.where(sql`lower(${musicGenre.name}) = lower(${name})`);
	if (genre) {
		return genre.id;
	}
	const [created] = await tx.insert(musicGenre).values({ name }).returning({ id: musicGenre.id });
	return created.id;
}

// The entity of each artist name, in order and once each: an existing one of the same name (case and accents ignored,
// whatever its kind), else a new one of kind `unknown` (not known to be a person or a group)
async function resolveArtists(tx: Tx, names: string[]) {
	const ids: string[] = [];
	for (const name of names) {
		const [existing] = await tx
			.select({ id: coreEntity.id })
			.from(coreEntity)
			.where(sql`unaccent(lower(${coreEntity.name})) = unaccent(lower(${name}))`)
			.orderBy(KIND_PRIORITY)
			.limit(1);
		const id = existing?.id ?? (await createEntity(tx, { kind: "unknown", name })).id;
		if (!ids.includes(id)) {
			ids.push(id);
		}
	}
	return ids;
}

// An album without listening is deleted (its node, cascading to its credits)
async function deleteIfEmpty(tx: Tx, albumId: string) {
	const [left] = await tx
		.select({ id: musicListening.id })
		.from(musicListening)
		.where(eq(musicListening.albumId, albumId))
		.limit(1);
	if (!left) {
		await tx.delete(coreNode).where(eq(coreNode.id, albumId));
	}
}
