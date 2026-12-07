import { eq, sql } from "drizzle-orm";
import { MongoClient } from "mongodb";

// One-off (ticket 02 of .scratch/comic): copies the Mongo `reading_manga` collection into the Postgres `comic`
// schema, in one transaction. Mongo is left untouched: the app reads it until ticket 03.
// Refuses to run when comic.work already has rows. --dry-run does every write then rolls back.
// Usage, from server/ after a build: npm run migrate-comic [-- --dry-run]
import type { CreditRow, MongoManga } from "./comic-migration.utils.js";

import { envSchema } from "../config/env.schema.js";
import { createDrizzle } from "../database/drizzle.js";
import { createEntity, type Tx } from "../database/node.query.js";
import {
	comicEdition,
	comicReading,
	comicWork,
	comicWorkContributor,
	coreEntity,
	coreNode,
} from "../database/schema.js";
import { toComicRows } from "./comic-migration.utils.js";

const dryRun = process.argv.includes("--dry-run");
const env = envSchema.pick({ DATABASE_URL: true, MONGODB_URL: true }).parse(process.env);

class DryRun extends Error {}

const mongo = new MongoClient(env.MONGODB_URL);
const documents = await mongo
	.db()
	.collection<MongoManga>("reading_manga")
	.find({}, { projection: { _id: 0 } })
	.toArray()
	.finally(() => mongo.close());

const rows = toComicRows(documents);

// Same key as the entity search: case and accents ignored ("Masashi KISHIMOTO" = "Masashi Kishimoto")
const nameKey = (name: string) =>
	name
		.normalize("NFD")
		.replace(/\p{Diacritic}/gu, "")
		.toLowerCase();

// The person entity of each credited name: an existing one of the same name (a book author…), else a new one
async function resolvePersons(tx: Tx, credits: CreditRow[]) {
	const ids = new Map<string, string>();
	const existing = await tx
		.select({ id: coreEntity.id, name: coreEntity.name, key: sql<string>`unaccent(lower(${coreEntity.name}))` })
		.from(coreEntity)
		.where(eq(coreEntity.kind, "person"));
	const existingById = new Map(existing.map((entity) => [entity.id, entity.name]));
	for (const entity of existing) ids.set(entity.key, entity.id);
	const created: string[] = [];
	// credited name -> the existing entity it is given to
	const reused = new Map<string, string>();
	for (const { name } of credits) {
		const id = ids.get(nameKey(name));
		if (id) {
			if (existingById.has(id)) reused.set(name, existingById.get(id)!);
			continue;
		}
		ids.set(nameKey(name), (await createEntity(tx, { kind: "person", name })).id);
		created.push(name);
	}
	return { entityOf: (name: string) => ids.get(nameKey(name))!, created, reused };
}

const db = createDrizzle(env.DATABASE_URL);
try {
	await db.transaction(async (tx) => {
		if ((await tx.select({ id: comicWork.id }).from(comicWork).limit(1)).length) {
			throw new Error("comic.work already has rows: already migrated");
		}

		const persons = await resolvePersons(tx, rows.credits);

		await tx
			.insert(coreNode)
			.values(rows.works.map(({ id, title }) => ({ id, type: "comic_work" as const, label: title })));
		await tx.insert(comicWork).values(rows.works);
		// two names of one work can resolve to the same person (case or accents only differ)
		const contributors = [
			...new Map(
				rows.credits.map((credit) => {
					const row = {
						workId: credit.workId,
						entityId: persons.entityOf(credit.name),
						role: credit.role,
						order: credit.order,
					};
					return [`${row.workId}|${row.entityId}|${row.role}`, row];
				}),
			).values(),
		];
		await tx.insert(comicWorkContributor).values(contributors);
		await tx.insert(comicEdition).values(rows.editions);
		await tx.insert(comicReading).values(rows.readings);

		const mongoReadings = documents.reduce((n, manga) => n + manga.readings.length, 0);
		console.log(
			[
				`${documents.length} manga(s), ${mongoReadings} Mongo reading(s)`,
				`-> ${rows.works.length} work(s) (${rows.works.filter(({ kind }) => kind !== "manga").length} not manga), ${rows.editions.length} edition(s), ${rows.readings.length} reading(s)`,
				`   ${contributors.length} credit(s): ${persons.created.length} person(s) created, ${persons.reused.size} existing reused`,
			].join("\n"),
		);
		if (dryRun) {
			console.log("\npersons created:");
			for (const name of persons.created.toSorted((a, b) => a.localeCompare(b))) console.log(`  ${name}`);
			console.log("existing persons reused:");
			for (const [credited, existing] of persons.reused) console.log(`  ${credited} -> ${existing}`);
			throw new DryRun();
		}
	});
	console.log("done");
} catch (error) {
	if (!(error instanceof DryRun)) throw error;
	console.log("dry run: rolled back");
} finally {
	await db.$client.end();
}
