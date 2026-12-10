import type { ExternalSource } from "@personal-tracker/shared/common";
import type { Game, GameCatchUp, GameContributorRole, GameOrigin, GameStatus } from "@personal-tracker/shared/game";

import type { EntityKind } from "../database/node.query.js";

// Pure part of the Mongo → Postgres game migration (ticket 02 of .scratch/game-postgres)

// A document of the Mongo `game` collection
export interface GameMongo {
	id: string;
	name: string;
	developper: string;
	editor: string;
	complete?: boolean;
	comment?: string;
	links?: Array<{ name: string; link: string }>;
	storeIds?: Game["storeIds"];
	capsule?: string;
	header?: string;
	plays: Array<{
		id: string;
		date: string;
		duration?: number;
		comment?: string;
		created?: string;
		origin?: GameOrigin;
		auto?: boolean;
		catchUp?: GameCatchUp;
	}>;
}

// the placeholder the store sync wrote when a store gave no developer / publisher: no credit
const UNKNOWN = "Inconnu";

// an existing entity named exactly like a credit string: the first kind of this list wins
const KIND_ORDER: EntityKind[] = ["organization", "person", "group", "unknown", "work"];

const KINDS = new Set<EntityKind>(KIND_ORDER);

// One developer / editor string and the entities it is credited to, edited by hand between the two runs. An entity
// with an `id` is an existing one; without, it is created (one entity per name and kind, shared by the entries).
export interface MappingEntry {
	source: string;
	entities: Array<{ id?: string; name: string; kind: EntityKind; creditedAs?: string }>;
}

export interface ExistingEntity {
	id: string;
	name: string;
	kind: EntityKind;
}

// The distinct developer / editor strings, trimmed, without the placeholder
export function creditStrings(games: GameMongo[]) {
	const strings = new Set(
		games.flatMap(({ developper, editor }) => [developper, editor].map((value) => value?.trim() ?? "")),
	);
	strings.delete("");
	strings.delete(UNKNOWN);
	return [...strings].toSorted((a, b) => a.localeCompare(b));
}

// The mapping to edit: the entries of `previous` kept as they are (manual edits survive a rerun), one proposal
// appended per new string: the existing entity of exactly that name, else a new organization
export function proposeMapping(strings: string[], existing: ExistingEntity[], previous: MappingEntry[] = []) {
	const byName = new Map<string, ExistingEntity[]>();
	for (const entity of existing) byName.set(entity.name, [...(byName.get(entity.name) ?? []), entity]);
	const known = new Set(previous.map(({ source }) => source));
	const ambiguous: string[] = [];
	const proposals = strings
		.filter((source) => !known.has(source))
		.map((source): MappingEntry => {
			const matches = (byName.get(source) ?? []).toSorted(
				(a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind),
			);
			if (matches.length > 1) ambiguous.push(source);
			const [found] = matches;
			return {
				source,
				entities: [
					found
						? { id: found.id, name: found.name, kind: found.kind }
						: { name: source, kind: "organization" },
				],
			};
		});
	return { mapping: [...previous, ...proposals], added: proposals.length, ambiguous };
}

// Strings that may name several people or companies ("A & B", "A, B, C"): to split by hand or not ("Nicalis, Inc.")
export function splitCandidates(strings: string[]) {
	return strings.filter((value) => /,|&| and /i.test(value));
}

// A store id on several games: refused by UNIQUE (source, external_id), to merge in Mongo first
export function sharedStoreIds(games: GameMongo[]) {
	const owners = new Map<string, string[]>();
	for (const game of games) {
		for (const [source, id] of Object.entries(game.storeIds ?? {})) {
			if (!id) continue;
			const key = `${source}:${id}`;
			owners.set(key, [...(owners.get(key) ?? []), game.name]);
		}
	}
	return [...owners].filter(([, names]) => names.length > 1).map(([key, names]) => ({ key, games: names }));
}

// The problems of an edited mapping: a credit string missing from it, an entity without name or with an unknown kind
export function mappingErrors(mapping: MappingEntry[], strings: string[]) {
	const sources = new Set(mapping.map(({ source }) => source));
	return [
		...strings.filter((value) => !sources.has(value)).map((value) => `"${value}" is not in the mapping`),
		...mapping.flatMap(({ source, entities }) =>
			entities.flatMap((entity) => [
				...(entity.name?.trim() ? [] : [`"${source}": an entity has no name`]),
				...(KINDS.has(entity.kind) ? [] : [`"${source}": unknown kind "${entity.kind}"`]),
			]),
		),
	];
}

// The key of a mapped entity: its id when it exists, else its name and kind (a new entity named in several entries is
// created once)
export function entityKey({ id, name, kind }: MappingEntry["entities"][number]) {
	return id ?? `${kind}:${name.trim()}`;
}

function toStatus(complete: boolean | undefined): GameStatus | null {
	if (complete === undefined) return null;
	return complete ? "complete" : "in-progress";
}

// The Postgres rows of the games (mapping checked by mappingErrors first). A credit names its entity by entityKey.
export function toGameRows(games: GameMongo[], mapping: MappingEntry[]) {
	const entitiesOf = new Map(mapping.map(({ source, entities }) => [source, entities]));
	const rows = {
		games: [] as Array<{
			id: string;
			name: string;
			status: GameStatus | null;
			capsuleKey: string | null;
			headerKey: string | null;
		}>,
		externalIds: [] as Array<{ nodeId: string; source: ExternalSource; externalId: string }>,
		credits: [] as Array<{
			gameId: string;
			entity: string;
			role: GameContributorRole;
			creditedAs: string | null;
			order: number;
		}>,
		plays: [] as Array<{
			id: string;
			gameId: string;
			date: string;
			duration: number | null;
			comment: string | null;
			origin: GameMongo["plays"][number]["origin"] | null;
			auto: boolean;
			catchUp: GameMongo["plays"][number]["catchUp"] | null;
			createdAt?: string;
		}>,
	};
	for (const game of games) {
		if (game.links?.length || game.comment) {
			throw new Error(`"${game.name}" has links or a comment: not migrated (dropped by the spec)`);
		}
		rows.games.push({
			id: game.id,
			name: game.name,
			status: toStatus(game.complete),
			capsuleKey: game.capsule ?? null,
			headerKey: game.header ?? null,
		});
		for (const [source, externalId] of Object.entries(game.storeIds ?? {})) {
			if (externalId) rows.externalIds.push({ nodeId: game.id, source: source as ExternalSource, externalId });
		}
		const roles: Array<[GameContributorRole, string]> = [
			["developer", game.developper],
			["publisher", game.editor],
		];
		for (const [role, value] of roles) {
			const seen = new Set<string>();
			for (const entity of entitiesOf.get(value?.trim()) ?? []) {
				const key = entityKey(entity);
				if (seen.has(key)) continue;
				seen.add(key);
				rows.credits.push({
					gameId: game.id,
					entity: key,
					role,
					creditedAs: entity.creditedAs?.trim() || null,
					order: seen.size - 1,
				});
			}
		}
		for (const play of game.plays) {
			rows.plays.push({
				id: play.id,
				gameId: game.id,
				date: play.date,
				duration: play.duration ?? null,
				comment: play.comment ?? null,
				origin: play.origin ?? null,
				auto: play.auto ?? false,
				catchUp: play.catchUp ?? null,
				...(play.created ? { createdAt: play.created } : {}),
			});
		}
	}
	return rows;
}
