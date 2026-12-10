import { sql } from "drizzle-orm";
import { MongoClient } from "mongodb";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
// One-off (ticket 02 of .scratch/game-postgres): copies the Mongo `game` collection into the Postgres `game` schema.
// Two runs, the developer / editor strings being confirmed by hand in between:
// - `--dry-run --mapping <file>` writes the mapping file (one entry per string, kept on a rerun) and prints the report;
//   nothing is written to Postgres;
// - `--mapping <file>` migrates in one transaction, refusing a string missing from the mapping. Refuses to run on a
//   non-empty `game` schema. Mongo is left untouched: the app reads it until ticket 03.
// Usage, from server/ after a build: npm run migrate-game -- [--dry-run] --mapping <file>

import { envSchema } from "../config/env.schema.js";
import { createDrizzle } from "../database/drizzle.js";
import { createEntity } from "../database/node.query.js";
import { coreEntity, coreExternalId, coreNode, gameGame, gameGameContributor, gamePlay } from "../database/schema.js";
import {
	type GameMongo,
	creditStrings,
	entityKey,
	type MappingEntry,
	mappingErrors,
	proposeMapping,
	sharedStoreIds,
	splitCandidates,
	toGameRows,
} from "./game-migration.utils.js";

const dryRun = process.argv.includes("--dry-run");
const mappingPath = process.argv[process.argv.indexOf("--mapping") + 1];
if (!process.argv.includes("--mapping") || !mappingPath) {
	throw new Error("usage: migrate-game [--dry-run] --mapping <file>");
}
const env = envSchema.pick({ DATABASE_URL: true, MONGODB_URL: true }).parse(process.env);

const mongo = new MongoClient(env.MONGODB_URL);
const games = await mongo
	.db()
	.collection<GameMongo>("game")
	.find({}, { projection: { _id: 0 } })
	.toArray()
	.finally(() => mongo.close());
const strings = creditStrings(games);

function section(title: string, lines: string[]) {
	console.log(`\n## ${title} (${lines.length})`);
	for (const line of lines) console.log(`  ${line}`);
}

const db = createDrizzle(env.DATABASE_URL);
try {
	const existing = await db
		.select({ id: coreEntity.id, name: coreEntity.name, kind: coreEntity.kind })
		.from(coreEntity);

	if (dryRun) {
		const previous: MappingEntry[] = existsSync(mappingPath) ? JSON.parse(readFileSync(mappingPath, "utf8")) : [];
		const { mapping, added, ambiguous } = proposeMapping(strings, existing, previous);
		writeFileSync(mappingPath, `${JSON.stringify(mapping, null, "\t")}\n`);
		console.log(
			`${games.length} game(s), ${strings.length} developer/editor string(s): ${added} new entr(y/ies) in ${mappingPath}`,
		);
		section("strings to split or not", splitCandidates(strings));
		section(
			"existing entities proposed",
			mapping
				.filter(({ source, entities }) => strings.includes(source) && entities.some(({ id }) => id))
				.map(
					({ source, entities }) =>
						`${source} -> ${entities.map(({ name, kind }) => `${name} (${kind})`).join(", ")}`,
				),
		);
		section("several entities of this exact name (the first by kind proposed)", ambiguous);
		section(
			"store ids on several games (refused: merge them first)",
			sharedStoreIds(games).map(({ key, games: names }) => `${key}: ${names.join(", ")}`),
		);
		section(
			"mapping entries no longer used",
			mapping.filter(({ source }) => !strings.includes(source)).map(({ source }) => source),
		);
	} else {
		const mapping: MappingEntry[] = JSON.parse(readFileSync(mappingPath, "utf8"));
		const errors = mappingErrors(mapping, strings);
		const existingIds = new Set(existing.map(({ id }) => id));
		for (const { source, entities } of mapping) {
			for (const { id } of entities) {
				if (id && !existingIds.has(id)) errors.push(`"${source}": no entity ${id}`);
			}
		}
		if (errors.length) throw new Error(`mapping refused:\n${errors.join("\n")}`);
		const rows = toGameRows(games, mapping);

		await db.transaction(async (tx) => {
			const [{ count }] = await tx
				.execute<{ count: number }>(sql`select count(*)::int as count from game.game`)
				.then((result) => result.rows);
			if (count) throw new Error("game.game already has rows: already migrated");

			// the entity of each mapped entity key: an existing one, or created once
			const entityIds = new Map<string, string>();
			const created: string[] = [];
			for (const { entities } of mapping) {
				for (const entity of entities) {
					const key = entityKey(entity);
					if (entityIds.has(key)) continue;
					if (entity.id) {
						entityIds.set(key, entity.id);
					} else {
						entityIds.set(
							key,
							(await createEntity(tx, { kind: entity.kind, name: entity.name.trim() })).id,
						);
						created.push(`${entity.name.trim()} (${entity.kind})`);
					}
				}
			}

			await tx
				.insert(coreNode)
				.values(rows.games.map(({ id, name }) => ({ id, type: "game" as const, label: name })));
			await tx.insert(gameGame).values(rows.games);
			if (rows.externalIds.length) await tx.insert(coreExternalId).values(rows.externalIds);
			if (rows.credits.length) {
				await tx
					.insert(gameGameContributor)
					.values(
						rows.credits.map(({ entity, ...credit }) => ({ ...credit, entityId: entityIds.get(entity)! })),
					);
			}
			await tx.insert(gamePlay).values(rows.plays);

			console.log(
				[
					`${games.length} Mongo game(s)`,
					`-> ${rows.games.length} game(s), ${rows.plays.length} play(s), ${rows.externalIds.length} external id(s)`,
					`   ${rows.credits.length} credit(s): ${created.length} new entities, ${entityIds.size - created.length} existing entities reused`,
				].join("\n"),
			);
			section(
				"entities created",
				created.toSorted((a, b) => a.localeCompare(b)),
			);
		});
		console.log("done");
	}
} finally {
	await db.$client.end();
}
