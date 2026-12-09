import { sql } from "drizzle-orm";
import { MongoClient } from "mongodb";

// One-off (ticket 02 of .scratch/music-postgres): copies the Mongo `music_listening` and `music_genre` collections
// into the Postgres `music` schema, in one transaction. Mongo is left untouched: the app reads it until ticket 03.
// Refuses to run when music.album or music.genre already has rows. --dry-run does every write, prints the report
// (merged spellings, reused entities, partial listenings, disagreeing albums), then rolls back.
// Usage, from server/ after a build: npm run migrate-music [-- --dry-run]
import type { MongoGenreGroup, MongoListening } from "./music-migration.utils.js";

import { envSchema } from "../config/env.schema.js";
import { createDrizzle } from "../database/drizzle.js";
import { createEntity, type EntityKind, type Tx } from "../database/node.query.js";
import { coreEntity, coreNode, musicAlbum, musicAlbumArtist, musicGenre, musicListening } from "../database/schema.js";
import { artistKey, nameKey, toMusicRows } from "./music-migration.utils.js";

const dryRun = process.argv.includes("--dry-run");
const env = envSchema.pick({ DATABASE_URL: true, MONGODB_URL: true }).parse(process.env);

class DryRun extends Error {}

const mongo = new MongoClient(env.MONGODB_URL);
const [listenings, groups] = await Promise.all([
	mongo
		.db()
		.collection<MongoListening>("music_listening")
		.find({}, { projection: { _id: 0 } })
		.toArray(),
	mongo
		.db()
		.collection<MongoGenreGroup>("music_genre")
		.find({}, { projection: { _id: 0 } })
		.toArray(),
]).finally(() => mongo.close());

const rows = toMusicRows(listenings, groups);

// Artists never given the existing entity of their name (decided 2026-12-09): the rapper Jäde is not the broadcast
// guest Jade
const NEW_ENTITY_ARTISTS = new Set(["Jäde"]);

// an existing entity named like several artists' key: the first kind of this list wins
const KIND_ORDER: EntityKind[] = ["person", "group", "organization", "work", "unknown"];

// The entity of each artist name: an existing one of the same name, whatever its kind (a show artist, a broadcast
// host…), else a new one of kind `unknown` (not known to be a person or a group; the dev DB was migrated with `person`,
// switched to `unknown` by the migration entity_kind_unknown)
async function resolveArtists(tx: Tx, names: string[]) {
	const existing = await tx
		.select({
			id: coreEntity.id,
			name: coreEntity.name,
			kind: coreEntity.kind,
			key: sql<string>`unaccent(lower(${coreEntity.name}))`,
		})
		.from(coreEntity);
	const byKey = new Map<string, (typeof existing)[number]>();
	const ambiguous: string[] = [];
	for (const entity of existing.toSorted((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind))) {
		if (byKey.has(entity.key)) ambiguous.push(entity.key);
		else byKey.set(entity.key, entity);
	}

	const ids = new Map<string, string>();
	const created: string[] = [];
	const reused: Array<{ name: string; entity: string; kind: EntityKind; ambiguous: boolean }> = [];
	for (const name of new Set(names)) {
		const key = artistKey(name);
		const found = NEW_ENTITY_ARTISTS.has(name) ? undefined : byKey.get(nameKey(name));
		if (found) {
			ids.set(key, found.id);
			reused.push({ name, entity: found.name, kind: found.kind, ambiguous: ambiguous.includes(key) });
		} else {
			ids.set(key, (await createEntity(tx, { kind: "unknown", name })).id);
			created.push(name);
		}
	}
	return { entityOf: (name: string) => ids.get(artistKey(name))!, created, reused };
}

function printReport(artists: Awaited<ReturnType<typeof resolveArtists>>) {
	const { report } = rows;
	const section = (title: string, lines: string[]) => {
		console.log(`\n## ${title} (${lines.length})`);
		for (const line of lines) console.log(`  ${line}`);
	};
	const credit = (names: string[], album: string) => `${names.join(", ")} – ${album}`;
	section(
		"genres in several groups (the last group kept)",
		report.genreInSeveralGroups.map(({ genre, groups, kept }) => `${genre}: ${groups.join(", ")} -> ${kept}`),
	);
	section(
		"genre spellings merged",
		report.mergedGenres.map(({ spellings, kept }) => `${spellings.join(" / ")} -> ${kept}`),
	);
	section(
		"artist spellings merged",
		report.mergedArtists.map(({ spellings, kept }) => `${spellings.join(" / ")} -> ${kept}`),
	);
	section(
		"existing entities reused",
		artists.reused.map(
			({ name, entity, kind, ambiguous }) =>
				`${name} -> ${entity} (${kind})${ambiguous ? " [several entities of this name]" : ""}`,
		),
	);
	section(
		"partial listenings",
		report.partialListenings.map(
			({ album, artists: names, date, duration, albumDuration }) =>
				`${date} ${credit(names, album)}: ${duration} / ${albumDuration} min`,
		),
	);
	for (const field of ["releaseDate", "genre", "compilation"] as const) {
		section(
			`albums whose listenings disagree on ${field} (the most recent kept)`,
			report.disagreements
				.filter((disagreement) => disagreement.field === field)
				.map(
					({ album, artists: names, values, kept }) =>
						`${credit(names, album)}: ${values.map((value) => value || "(empty)").join(" | ")} -> ${kept || "(empty)"}`,
				),
		);
	}
	section(
		"entities created (unknown)",
		artists.created.toSorted((a, b) => a.localeCompare(b)),
	);
}

const db = createDrizzle(env.DATABASE_URL);
try {
	await db.transaction(async (tx) => {
		const [{ albums, genres }] = await tx
			.execute<{ albums: number; genres: number }>(
				sql`select (select count(*) from music.album)::int as albums, (select count(*) from music.genre)::int as genres`,
			)
			.then((result) => result.rows);
		if (albums || genres) {
			throw new Error("music.album or music.genre already has rows: already migrated");
		}

		const artists = await resolveArtists(
			tx,
			rows.artists.map(({ name }) => name),
		);

		await tx.insert(musicGenre).values(rows.genres);
		await tx
			.insert(coreNode)
			.values(rows.albums.map(({ id, title }) => ({ id, type: "album" as const, label: title })));
		await tx.insert(musicAlbum).values(rows.albums);
		await tx
			.insert(musicAlbumArtist)
			.values(
				rows.artists.map(({ albumId, name, order }) => ({ albumId, entityId: artists.entityOf(name), order })),
			);
		await tx.insert(musicListening).values(rows.listenings);

		console.log(
			[
				`${listenings.length} Mongo listening(s), ${groups.length} genre group(s)`,
				`-> ${rows.genres.length} genre(s) (${rows.genres.filter(({ parentId }) => parentId).length} under a group), ${rows.albums.length} album(s), ${rows.listenings.length} listening(s) (${rows.listenings.filter(({ duration }) => duration !== null).length} partial)`,
				`   ${rows.artists.length} credit(s): ${artists.created.length} new entities, ${artists.reused.length} existing entities reused`,
			].join("\n"),
		);
		if (dryRun) {
			printReport(artists);
			throw new DryRun();
		}
	});
	console.log("done");
} catch (error) {
	if (!(error instanceof DryRun)) throw error;
	console.log("\ndry run: rolled back");
} finally {
	await db.$client.end();
}
