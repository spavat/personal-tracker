import { type AnyColumn, type SQL, sql } from "drizzle-orm";

import {
	broadcastEpisode,
	broadcastProgram,
	bookBook,
	bookEdition,
	coreEntity,
	gameGameContributor,
	musicAlbumArtist,
} from "../database/schema.js";

// The node types are generic, but two things depend on the row a node stands for. They are read here, in SQL, so a
// link list stays one query.

// What tells apart two nodes of the same label: an episode's program, an edition's book, an album's artists; null for
// the other types
export function nodeSubtitle(id: AnyColumn, type: AnyColumn) {
	return sql<string | null>`case ${type}
		when 'episode' then (
			select ${broadcastProgram.name} from ${broadcastEpisode}
			join ${broadcastProgram} on ${broadcastProgram.id} = ${broadcastEpisode.programId}
			where ${broadcastEpisode.id} = ${id}
		)
		when 'book_edition' then (
			select ${bookBook.title} from ${bookEdition}
			join ${bookBook} on ${bookBook.id} = ${bookEdition.bookId}
			where ${bookEdition.id} = ${id}
		)
		when 'album' then (
			select string_agg(coalesce(${musicAlbumArtist.creditedAs}, ${coreEntity.name}), ' • ' order by ${musicAlbumArtist.order})
			from ${musicAlbumArtist}
			join ${coreEntity} on ${coreEntity.id} = ${musicAlbumArtist.entityId}
			where ${musicAlbumArtist.albumId} = ${id}
		)
		when 'game' then (
			select string_agg(coalesce(${gameGameContributor.creditedAs}, ${coreEntity.name}), ', ' order by ${gameGameContributor.order})
			from ${gameGameContributor}
			join ${coreEntity} on ${coreEntity.id} = ${gameGameContributor.entityId}
			where ${gameGameContributor.gameId} = ${id} and ${gameGameContributor.role} = 'developer'
		)
	end`;
}

// The node whose page shows it: an episode's program, an edition's book; null for the other types
export function nodeParentId(id: AnyColumn, type: AnyColumn) {
	return sql<string | null>`case ${type}
		when 'episode' then (select ${broadcastEpisode.programId} from ${broadcastEpisode} where ${broadcastEpisode.id} = ${id})
		when 'book_edition' then (select ${bookEdition.bookId} from ${bookEdition} where ${bookEdition.id} = ${id})
	end`;
}

// A visitor sees every node but a private program and the episodes of one
export function nodeIsPublic(id: AnyColumn | SQL | string): SQL {
	return sql`not exists (
		select 1 from ${broadcastProgram}
		where ${broadcastProgram.private}
		and (
			${broadcastProgram.id} = ${id}
			or ${broadcastProgram.id} = (select ${broadcastEpisode.programId} from ${broadcastEpisode} where ${broadcastEpisode.id} = ${id})
		)
	)`;
}
