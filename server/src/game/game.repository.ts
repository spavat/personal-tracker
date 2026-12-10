import type {
	GameContributor,
	GameContributorRole,
	GameOrigin,
	GamePlay,
	GameStore,
} from "@personal-tracker/shared/game";
import type { GameStatus } from "@personal-tracker/shared/game";

import { Inject, Injectable, Logger } from "@nestjs/common";
import { and, between, eq, exists, gte, inArray, isNotNull, isNull, lte, or, type SQL, sql } from "drizzle-orm";

import type { Drizzle } from "../database/drizzle.js";

import { contains } from "../database/contains.query.js";
import { DRIZZLE } from "../database/database.tokens.js";
import {
	createEntity,
	createNode,
	findTakenExternalId,
	isExternalIdTaken,
	moveNodeLinks,
	renameNode,
	setExternalIds,
	type EntityKind,
	type Tx,
} from "../database/node.query.js";
import { coreEntity, coreExternalId, coreNode, gameGame, gameGameContributor, gamePlay } from "../database/schema.js";
import { cleanStoreIds } from "./game.entity.js";

// the external sources that are stores: a game's `storeIds`
const STORE_SOURCES = ["steam", "gog", "epic", "battleNet", "ubisoftConnect"] as const;

// a credit given by name (store sync): an existing entity of exactly that name, the first kind of this list winning,
// else a new organization
const KIND_ORDER: EntityKind[] = ["organization", "person", "group", "unknown", "work"];

type StoreIds = ReturnType<typeof cleanStoreIds>;
type PlayRow = typeof gamePlay.$inferSelect;

// A game as the repository returns it: `capsule` / `header` are S3 keys (the service turns them into URLs)
export interface GameRecord {
	id: string;
	name: string;
	status: GameStatus | null;
	contributors: GameContributor[];
	storeIds?: StoreIds;
	capsule?: string;
	header?: string;
	genre: string | null;
	subgenres: string[];
}
export type GameWithPlaysRecord = GameRecord & { plays: GamePlay[] };
export type GameOverviewRecord = GameRecord & {
	playCount: number;
	totalDuration: number;
	latestPlayDate: string | null;
	latestRealPlayDate: string | null;
	plays?: GamePlay[];
};

// A credit to write: an entity picked in the form, or a name from a store (found or created by exact name)
export type CreditInput = { role: GameContributorRole; creditedAs: string | null } & (
	| { entityId: string }
	| { name: string }
);

export interface GameInput {
	name: string;
	status: GameStatus | null;
	storeIds?: StoreIds;
	capsule?: string;
	header?: string;
	contributors: CreditInput[];
	// left out = none (a game created by the store sync)
	genre?: string | null;
	subgenres?: string[];
}

export type AutoPlay = GamePlay & { origin: GameOrigin; duration: number; auto: true };

interface GameListFilters {
	search: string;
	sortField: string;
	sortDirection: string;
	limit?: number;
	// only the games crediting this entity
	entityId?: string;
	// keep the plays (catch-ups excluded, like findPlaysInRange)
	withPlays?: boolean;
}

// The outer game's id, for the correlated subqueries below. Not ${gameGame.id}: Drizzle leaves a column unqualified in a
// select from one table ("id"), which a subquery would then read as its own table's id
const outerGameId = sql.raw('"game"."game"."id"');

const contributors = sql<GameContributor[]>`coalesce((
	select json_agg(
		json_build_object('entityId', e.id, 'name', e.name, 'kind', e.kind, 'creditedAs', c.credited_as, 'role', c.role)
		order by c.role, c."order"
	)
	from ${gameGameContributor} c join ${coreEntity} e on e.id = c.entity_id
	where c.game_id = ${outerGameId}
), '[]')`;

const storeIds = sql<StoreIds>`coalesce((
	select json_object_agg(x.source, x.external_id)
	from ${coreExternalId} x
	where x.node_id = ${outerGameId} and x.source in (${sql.join(
		STORE_SOURCES.map((source) => sql`${source}`),
		sql`, `,
	)})
), '{}')`;

// the name of a role's first credit: a game is sorted by its first developer / publisher
const firstCredit = (role: GameContributorRole) => sql`(
	select coalesce(c.credited_as, e.name)
	from ${gameGameContributor} c join ${coreEntity} e on e.id = c.entity_id
	where c.game_id = ${outerGameId} and c.role = ${role}
	order by c."order" limit 1
)`;

const gameColumns = {
	id: gameGame.id,
	name: gameGame.name,
	status: gameGame.status,
	capsuleKey: gameGame.capsuleKey,
	headerKey: gameGame.headerKey,
	genre: gameGame.genre,
	subgenres: gameGame.subgenres,
	contributors,
	storeIds,
};

function toGame({
	capsuleKey,
	headerKey,
	storeIds: ids,
	...game
}: {
	id: string;
	name: string;
	status: GameStatus | null;
	capsuleKey: string | null;
	headerKey: string | null;
	genre: string | null;
	subgenres: string[];
	contributors: GameContributor[];
	storeIds: StoreIds;
}): GameRecord {
	return {
		...game,
		...(Object.keys(ids).length ? { storeIds: ids } : {}),
		...(capsuleKey ? { capsule: capsuleKey } : {}),
		...(headerKey ? { header: headerKey } : {}),
	};
}

// a play as the API shows it: its NULL columns left out
function toPlay({ gameId: _gameId, duration, comment, origin, catchUp, createdAt, ...play }: PlayRow): GamePlay {
	return {
		...play,
		...(duration !== null ? { duration } : {}),
		...(comment !== null ? { comment } : {}),
		...(origin !== null ? { origin } : {}),
		...(catchUp !== null ? { catchUp } : {}),
		created: createdAt,
	};
}

function playRow(gameId: string, { id, date, duration, comment, origin, auto, catchUp, created }: GamePlay) {
	return {
		id,
		gameId,
		date,
		duration: duration ?? null,
		comment: comment ?? null,
		origin: origin ?? null,
		auto: auto ?? false,
		catchUp: catchUp ?? null,
		...(created ? { createdAt: created } : {}),
	};
}

const playsByGame = (rows: PlayRow[]) =>
	Map.groupBy(
		rows.map((row) => ({ gameId: row.gameId, play: toPlay(row) })),
		(row) => row.gameId,
	);

@Injectable()
export class GameRepository {
	private readonly logger = new Logger(GameRepository.name);

	constructor(@Inject(DRIZZLE) private readonly db: Drizzle) {}

	async findAll({
		search,
		sortField,
		sortDirection,
		limit,
		entityId,
		withPlays = false,
	}: GameListFilters): Promise<GameOverviewRecord[]> {
		const latestPlayDate = sql<string | null>`max(${gamePlay.date})::text`;
		// a catch-up is a lifetime total, not that day's play: it doesn't count as played
		const latestRealPlayDate = sql<
			string | null
		>`(max(${gamePlay.date}) filter (where ${gamePlay.catchUp} is null))::text`;
		const latestCreated = sql`max(${gamePlay.createdAt})`;
		const playCount = sql<number>`count(${gamePlay.id})::int`;
		const totalDuration = sql<number>`coalesce(sum(${gamePlay.duration}), 0)::int`;
		const sortValues: Record<string, SQL | typeof gameGame.name> = {
			name: gameGame.name,
			status: sql`${gameGame.status}`,
			developer: firstCredit("developer"),
			publisher: firstCredit("publisher"),
			latestPlayDate,
			latestRealPlayDate,
			playCount,
			totalDuration,
		};
		const sortValue = sortValues[sortField] ?? gameGame.name;

		const matches = search
			? or(
					contains(gameGame.name, search),
					exists(
						this.db
							.select({ id: gameGameContributor.entityId })
							.from(gameGameContributor)
							.innerJoin(coreEntity, eq(coreEntity.id, gameGameContributor.entityId))
							.where(and(eq(gameGameContributor.gameId, gameGame.id), contains(coreEntity.name, search))),
					),
				)
			: undefined;

		const query = this.db
			.select({ ...gameColumns, playCount, totalDuration, latestPlayDate, latestRealPlayDate })
			.from(gameGame)
			.leftJoin(gamePlay, eq(gamePlay.gameId, gameGame.id))
			.where(
				and(
					matches,
					entityId
						? exists(
								this.db
									.select({ id: gameGameContributor.entityId })
									.from(gameGameContributor)
									.where(
										and(
											eq(gameGameContributor.gameId, gameGame.id),
											eq(gameGameContributor.entityId, entityId),
										),
									),
							)
						: undefined,
				),
			)
			.groupBy(gameGame.id)
			.orderBy(
				sql`${sortValue} ${sql.raw(sortDirection === "desc" ? "desc" : "asc")} nulls last`,
				sql`${latestCreated} desc nulls last`,
				gameGame.name,
			)
			.$dynamic();
		const games: GameOverviewRecord[] = (await (limit ? query.limit(limit) : query)).map(
			({ playCount, totalDuration, latestPlayDate, latestRealPlayDate, ...game }) => ({
				...toGame(game),
				playCount,
				totalDuration,
				latestPlayDate,
				latestRealPlayDate,
			}),
		);
		if (!withPlays || !games.length) {
			return games;
		}
		const plays = playsByGame(
			await this.db
				.select()
				.from(gamePlay)
				.where(
					and(
						inArray(
							gamePlay.gameId,
							games.map(({ id }) => id),
						),
						isNull(gamePlay.catchUp),
					),
				),
		);
		return games.map((game) => ({ ...game, plays: (plays.get(game.id) ?? []).map(({ play }) => play) }));
	}

	// The games played in the period, with those plays only (catch-ups left out), the latest played first
	async findPlaysInRange({ from, to }: { from?: string; to?: string } = {}) {
		const period =
			from && to
				? between(gamePlay.date, from, to)
				: from
					? gte(gamePlay.date, from)
					: to
						? lte(gamePlay.date, to)
						: undefined;
		const plays = playsByGame(
			await this.db
				.select()
				.from(gamePlay)
				.where(and(period, isNull(gamePlay.catchUp))),
		);
		if (!plays.size) {
			return [];
		}
		const games = await this.db
			.select(gameColumns)
			.from(gameGame)
			.where(inArray(gameGame.id, [...plays.keys()]));
		const latest = (gamePlays: GamePlay[]) =>
			gamePlays.reduce((max, { date, created }) => {
				const key = `${date} ${created ?? ""}`;
				return key > max ? key : max;
			}, "");
		return games
			.map((game) => {
				const gamePlays = plays.get(game.id)!.map(({ play }) => play);
				return {
					...toGame(game),
					plays: gamePlays,
					latestPlayDate: latest(gamePlays).slice(0, 10),
					sortKey: latest(gamePlays),
				};
			})
			.toSorted((a, b) => b.sortKey.localeCompare(a.sortKey))
			.map(({ sortKey: _sortKey, ...game }) => game);
	}

	findTaxonomies() {
		return this.db.select({ genre: gameGame.genre, subgenres: gameGame.subgenres }).from(gameGame);
	}

	// null for an unknown game
	async findById(id: string): Promise<GameWithPlaysRecord | null> {
		const [game] = await this.db.select(gameColumns).from(gameGame).where(eq(gameGame.id, id));
		if (!game) {
			return null;
		}
		const plays = await this.db.select().from(gamePlay).where(eq(gamePlay.gameId, id));
		return { ...toGame(game), plays: plays.map(toPlay) };
	}

	// The S3 keys of a game's pictures, null for an unknown game
	async findPictures(id: string): Promise<{ capsule?: string; header?: string } | null> {
		const [game] = await this.db
			.select({ capsuleKey: gameGame.capsuleKey, headerKey: gameGame.headerKey })
			.from(gameGame)
			.where(eq(gameGame.id, id));
		if (!game) {
			return null;
		}
		return {
			...(game.capsuleKey ? { capsule: game.capsuleKey } : {}),
			...(game.headerKey ? { header: game.headerKey } : {}),
		};
	}

	// The game with its node, store ids, credits and first plays
	async insert(id: string, game: GameInput, plays: GamePlay[] = []) {
		await this.db.transaction(async (tx) => {
			await createNode(tx, { type: "game", label: game.name, id });
			await tx.insert(gameGame).values({ id, ...gameFields(game) });
			await setExternalIds(tx, id, cleanStoreIds(game.storeIds));
			await this.replaceContributors(tx, id, game.contributors);
			if (plays.length) {
				await tx.insert(gamePlay).values(plays.map((play) => playRow(id, play)));
			}
		});
		return (await this.findById(id))!;
	}

	// the updated game, null for an unknown id
	async update(id: string, game: GameInput) {
		const updated = await this.db.transaction(async (tx) => {
			const [row] = await tx
				.update(gameGame)
				.set(gameFields(game))
				.where(eq(gameGame.id, id))
				.returning({ id: gameGame.id });
			if (!row) {
				return false;
			}
			await renameNode(tx, id, game.name);
			await setExternalIds(tx, id, cleanStoreIds(game.storeIds));
			await this.replaceContributors(tx, id, game.contributors);
			return true;
		});
		return updated ? this.findById(id) : null;
	}

	// the first of these store ids held by another game than `gameId`
	findTakenStoreId(storeIds: StoreIds, gameId?: string) {
		return findTakenExternalId(this.db, storeIds, gameId);
	}

	// false for an unknown game
	async pushPlay(gameId: string, play: GamePlay) {
		const [game] = await this.db.select({ id: gameGame.id }).from(gameGame).where(eq(gameGame.id, gameId));
		if (!game) {
			return false;
		}
		await this.db.insert(gamePlay).values(playRow(gameId, play));
		return true;
	}

	// Sets the given fields of a play (a field left out keeps its value); the play, null for an unknown game or play
	async updatePlay(gameId: string, playId: string, play: Partial<GamePlay>) {
		const { id: _id, created: _created, ...fields } = play;
		const set = Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));
		const [row] = await this.db
			.update(gamePlay)
			.set(set)
			.where(and(eq(gamePlay.id, playId), eq(gamePlay.gameId, gameId)))
			.returning();
		return row ? toPlay(row) : null;
	}

	// false for an unknown game or play
	async deletePlay(gameId: string, playId: string) {
		const deleted = await this.db
			.delete(gamePlay)
			.where(and(eq(gamePlay.id, playId), eq(gamePlay.gameId, gameId)))
			.returning({ id: gamePlay.id });
		return deleted.length > 0;
	}

	// --- store sync ---

	/** Every game with what matching and catch-up need: names, store ids, plays and pictures. */
	// Per entity (or only this one) and role: the games it is credited on (the entity directory's counts)
	findEntityGameIds(entityId?: string) {
		return this.db
			.select({
				entityId: gameGameContributor.entityId,
				role: gameGameContributor.role,
				ids: sql<string[]>`array_agg(${gameGameContributor.gameId})::text[]`,
			})
			.from(gameGameContributor)
			.where(entityId ? eq(gameGameContributor.entityId, entityId) : undefined)
			.groupBy(gameGameContributor.entityId, gameGameContributor.role);
	}

	// An entity merge: the games of `fromId` credit `toId` (once per role: a game crediting both in a role keeps the
	// credit of `toId`)
	async moveEntityCredits(tx: Tx, fromId: string, toId: string) {
		await tx.execute(sql`
			delete from ${gameGameContributor} f
			where f.entity_id = ${fromId} and exists (
				select 1 from ${gameGameContributor} t
				where t.entity_id = ${toId} and t.game_id = f.game_id and t.role = f.role
			)`);
		await tx.update(gameGameContributor).set({ entityId: toId }).where(eq(gameGameContributor.entityId, fromId));
	}

	async findAllForSync() {
		const [games, plays] = await Promise.all([
			this.db.select(gameColumns).from(gameGame),
			this.db.select().from(gamePlay).then(playsByGame),
		]);
		return games.map((row) => {
			const { id, name, storeIds: ids, capsule, header } = toGame(row);
			return {
				id,
				name,
				...(ids ? { storeIds: ids } : {}),
				...(capsule ? { capsule } : {}),
				...(header ? { header } : {}),
				plays: (plays.get(id) ?? []).map(({ play }) => play),
			};
		});
	}

	/** The game's id in a store (replacing another one); false when another game already has it (logged). */
	async setStoreId(gameId: string, store: GameStore, storeGameId: string) {
		try {
			await this.db
				.insert(coreExternalId)
				.values({ nodeId: gameId, source: store, externalId: storeGameId })
				.onConflictDoUpdate({
					target: [coreExternalId.nodeId, coreExternalId.source],
					set: { externalId: storeGameId },
				});
			return true;
		} catch (error) {
			if (!isExternalIdTaken(error)) throw error;
			this.logger.warn(`${store} id ${storeGameId} is already on another game: not set on ${gameId}`);
			return false;
		}
	}

	/**
	 * Adds the play's minutes to the game's synced play of that day and origin (never to a catch-up), or adds the
	 * play when there is none.
	 */
	async addToAutoPlay(gameId: string, play: AutoPlay) {
		await this.db
			.insert(gamePlay)
			.values(playRow(gameId, play))
			.onConflictDoUpdate({
				target: [gamePlay.gameId, gamePlay.date, gamePlay.origin],
				targetWhere: sql`${gamePlay.auto} and ${gamePlay.catchUp} is null`,
				set: { duration: sql`${gamePlay.duration} + excluded.duration` },
			});
	}

	/**
	 * Replaces the game's catch-up of that origin (whatever its date) by `play`; without a play, removes it. A
	 * catch-up edited by hand is a manual play: left alone (the new catch-up already subtracts it).
	 */
	async replaceCatchUp(gameId: string, origin: GameOrigin, play?: AutoPlay) {
		await this.db.transaction(async (tx) => {
			await tx
				.delete(gamePlay)
				.where(
					and(
						eq(gamePlay.gameId, gameId),
						eq(gamePlay.origin, origin),
						eq(gamePlay.auto, true),
						isNotNull(gamePlay.catchUp),
					),
				);
			if (play) {
				await tx.insert(gamePlay).values(playRow(gameId, play));
			}
		});
	}

	/** Removes the synced plays of a day for these origins, on every game (replay); catch-ups stay. */
	async deleteAutoPlays(date: string, origins: GameOrigin[]) {
		await this.db
			.delete(gamePlay)
			.where(
				and(
					eq(gamePlay.date, date),
					inArray(gamePlay.origin, origins),
					eq(gamePlay.auto, true),
					isNull(gamePlay.catchUp),
				),
			);
	}

	/** Sets the pictures of a game found by the store sync (S3 keys). */
	async updatePictures(gameId: string, { capsule, header }: { capsule?: string; header?: string }) {
		await this.db
			.update(gameGame)
			.set({ ...(capsule ? { capsuleKey: capsule } : {}), ...(header ? { headerKey: header } : {}) })
			.where(eq(gameGame.id, gameId));
	}

	/**
	 * Merges a duplicate into the kept game, then deletes it: its plays (a synced play of a day and origin the kept
	 * game also has adds its minutes to it; a catch-up of an origin the kept game also has is dropped), store ids
	 * (the kept game's id wins per store), credits, links (see moveNodeLinks), the pictures the kept game lacks and,
	 * when it has no genre, the removed game's genre and subgenres.
	 */
	async merge(keepId: string, removeId: string) {
		await this.db.transaction(async (tx) => {
			await tx.execute(sql`
				update ${gamePlay} k set duration = coalesce(k.duration, 0) + coalesce(r.duration, 0)
				from ${gamePlay} r
				where k.game_id = ${keepId} and r.game_id = ${removeId}
					and k.auto and k.catch_up is null and r.auto and r.catch_up is null
					and k.date = r.date and k.origin = r.origin`);
			await tx.execute(sql`
				delete from ${gamePlay} r
				where r.game_id = ${removeId} and r.auto and exists (
					select 1 from ${gamePlay} k
					where k.game_id = ${keepId} and k.auto and k.origin = r.origin
						and ((r.catch_up is null and k.catch_up is null and k.date = r.date)
							or (r.catch_up is not null and k.catch_up is not null))
				)`);
			await tx.update(gamePlay).set({ gameId: keepId }).where(eq(gamePlay.gameId, removeId));

			await tx.execute(sql`
				delete from ${coreExternalId} r
				where r.node_id = ${removeId}
					and exists (select 1 from ${coreExternalId} k where k.node_id = ${keepId} and k.source = r.source)`);
			await tx.update(coreExternalId).set({ nodeId: keepId }).where(eq(coreExternalId.nodeId, removeId));

			await tx.execute(sql`
				insert into ${gameGameContributor} (game_id, entity_id, role, credited_as, "order")
				select ${keepId}, entity_id, role, credited_as, "order" from ${gameGameContributor} where game_id = ${removeId}
				on conflict do nothing`);
			await moveNodeLinks(tx, removeId, keepId);

			await tx.execute(sql`
				update ${gameGame} k
				set capsule_key = coalesce(k.capsule_key, r.capsule_key), header_key = coalesce(k.header_key, r.header_key),
					genre = coalesce(k.genre, r.genre),
					subgenres = case when k.genre is null then r.subgenres else k.subgenres end
				from ${gameGame} r
				where k.id = ${keepId} and r.id = ${removeId}`);
			await tx.delete(coreNode).where(eq(coreNode.id, removeId));
		});
	}

	private async replaceContributors(tx: Tx, gameId: string, credits: CreditInput[]) {
		await tx.delete(gameGameContributor).where(eq(gameGameContributor.gameId, gameId));
		const entityIds = await this.resolveEntities(
			tx,
			credits.flatMap((credit) => ("name" in credit ? [credit.name] : [])),
		);
		const seen = new Set<string>();
		const orders = new Map<GameContributorRole, number>();
		const rows = credits.flatMap((credit) => {
			const entityId = "entityId" in credit ? credit.entityId : entityIds.get(credit.name)!;
			const key = `${credit.role}|${entityId}`;
			if (seen.has(key)) {
				return [];
			}
			seen.add(key);
			const order = orders.get(credit.role) ?? 0;
			orders.set(credit.role, order + 1);
			return [{ gameId, entityId, role: credit.role, creditedAs: credit.creditedAs, order }];
		});
		if (rows.length) {
			await tx.insert(gameGameContributor).values(rows);
		}
	}

	// The entity of each name: the existing one of exactly that name (by KIND_ORDER), else a new organization
	private async resolveEntities(tx: Tx, names: string[]) {
		const ids = new Map<string, string>();
		if (!names.length) {
			return ids;
		}
		const existing = await tx
			.select({ id: coreEntity.id, name: coreEntity.name, kind: coreEntity.kind })
			.from(coreEntity)
			.where(inArray(coreEntity.name, names));
		for (const entity of existing.toSorted((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind))) {
			if (!ids.has(entity.name)) ids.set(entity.name, entity.id);
		}
		for (const name of new Set(names)) {
			if (!ids.has(name)) {
				ids.set(name, (await createEntity(tx, { kind: "organization", name })).id);
				this.logger.log(`entity created for a store credit: ${name}`);
			}
		}
		return ids;
	}
}

function gameFields({ name, status, capsule, header, genre, subgenres }: GameInput) {
	return {
		name,
		status,
		capsuleKey: capsule ?? null,
		headerKey: header ?? null,
		genre: genre ?? null,
		subgenres: subgenres ?? [],
	};
}
