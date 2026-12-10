import { describe, expect, it } from "vitest";

import type { GameMongo, MappingEntry } from "./game-migration.utils.js";

import {
	creditStrings,
	mappingErrors,
	proposeMapping,
	sharedStoreIds,
	splitCandidates,
	toGameRows,
} from "./game-migration.utils.js";

const game = (fields: Partial<GameMongo> & Pick<GameMongo, "id">): GameMongo => ({
	name: "Portal",
	developper: "Valve",
	editor: "Valve",
	plays: [],
	...fields,
});

describe("creditStrings", () => {
	it("lists the distinct trimmed strings, without the placeholder or an empty one", () => {
		expect(
			creditStrings([
				game({ id: "a", developper: "Omni Systems ", editor: "Omni Systems" }),
				game({ id: "b", developper: "Inconnu", editor: "" }),
				game({ id: "c" }),
			]),
		).toEqual(["Omni Systems", "Valve"]);
	});
});

describe("proposeMapping", () => {
	it("proposes the existing entity of exactly that name, else a new organization", () => {
		const { mapping } = proposeMapping(
			["Square Enix", "Valve", "square enix"],
			[{ id: "e1", name: "Square Enix", kind: "organization" }],
		);
		expect(mapping).toEqual([
			{ source: "Square Enix", entities: [{ id: "e1", name: "Square Enix", kind: "organization" }] },
			{ source: "Valve", entities: [{ name: "Valve", kind: "organization" }] },
			{ source: "square enix", entities: [{ name: "square enix", kind: "organization" }] },
		]);
	});

	it("prefers an organization among several entities of that name, and reports the name", () => {
		const { mapping, ambiguous } = proposeMapping(
			["Mossmouth"],
			[
				{ id: "p", name: "Mossmouth", kind: "person" },
				{ id: "o", name: "Mossmouth", kind: "organization" },
			],
		);
		expect(mapping[0].entities).toEqual([{ id: "o", name: "Mossmouth", kind: "organization" }]);
		expect(ambiguous).toEqual(["Mossmouth"]);
	});

	it("keeps the entries of a previous mapping and only appends the new strings", () => {
		const previous: MappingEntry[] = [
			{ source: "Rudolf Kremers & Alex May", entities: [{ name: "Rudolf Kremers", kind: "person" }] },
		];
		const { mapping, added } = proposeMapping(["Rudolf Kremers & Alex May", "Valve"], [], previous);
		expect(mapping).toEqual([
			...previous,
			{ source: "Valve", entities: [{ name: "Valve", kind: "organization" }] },
		]);
		expect(added).toBe(1);
	});
});

describe("report helpers", () => {
	it("lists the strings that may name several entities", () => {
		expect(splitCandidates(["Nicalis, Inc.", "Rudolf Kremers & Alex May", "Valve", "Bread and Butter"])).toEqual([
			"Nicalis, Inc.",
			"Rudolf Kremers & Alex May",
			"Bread and Butter",
		]);
	});

	it("lists the store ids on several games", () => {
		expect(
			sharedStoreIds([
				game({ id: "a", name: "A", storeIds: { steam: "1", gog: "9" } }),
				game({ id: "b", name: "B", storeIds: { steam: "1" } }),
			]),
		).toEqual([{ key: "steam:1", games: ["A", "B"] }]);
	});
});

describe("mappingErrors", () => {
	it("refuses a string missing from the mapping, an entity without name or of an unknown kind", () => {
		const mapping = [
			{ source: "Valve", entities: [{ name: " ", kind: "organization" }] },
			{ source: "Two Tribes", entities: [{ name: "Two Tribes", kind: "studio" }] },
		] as MappingEntry[];
		expect(mappingErrors(mapping, ["Valve", "Two Tribes", "Croteam"])).toEqual([
			'"Croteam" is not in the mapping',
			'"Valve": an entity has no name',
			'"Two Tribes": unknown kind "studio"',
		]);
	});
});

describe("toGameRows", () => {
	const mapping: MappingEntry[] = [
		{ source: "Valve", entities: [{ id: "valve", name: "Valve", kind: "organization" }] },
		{
			source: "Rudolf Kremers & Alex May",
			entities: [
				{ name: "Rudolf Kremers", kind: "person" },
				{ name: "Alex May", kind: "person" },
			],
		},
		{
			source: "CAPCOM Co., Ltd.",
			entities: [{ name: "Capcom", kind: "organization", creditedAs: "CAPCOM Co., Ltd." }],
		},
		{ source: "Capcom", entities: [{ name: "Capcom", kind: "organization" }] },
	];

	it("maps the game, its status, pictures and store ids", () => {
		const rows = toGameRows(
			[
				game({ id: "a", complete: true, capsule: "k/a.capsule.avif", storeIds: { steam: "400", epic: "" } }),
				game({ id: "b", complete: false }),
				game({ id: "c" }),
			],
			mapping,
		);
		expect(rows.games).toEqual([
			{ id: "a", name: "Portal", status: "complete", capsuleKey: "k/a.capsule.avif", headerKey: null },
			{ id: "b", name: "Portal", status: "in-progress", capsuleKey: null, headerKey: null },
			{ id: "c", name: "Portal", status: null, capsuleKey: null, headerKey: null },
		]);
		expect(rows.externalIds).toEqual([{ nodeId: "a", source: "steam", externalId: "400" }]);
	});

	it("credits each mapped entity per role, in the mapping order; the placeholder gives no credit", () => {
		const rows = toGameRows(
			[
				game({ id: "a", developper: "Rudolf Kremers & Alex May", editor: "Valve" }),
				game({ id: "b", developper: "Inconnu", editor: "CAPCOM Co., Ltd. " }),
			],
			mapping,
		);
		expect(rows.credits).toEqual([
			{ gameId: "a", entity: "person:Rudolf Kremers", role: "developer", creditedAs: null, order: 0 },
			{ gameId: "a", entity: "person:Alex May", role: "developer", creditedAs: null, order: 1 },
			{ gameId: "a", entity: "valve", role: "publisher", creditedAs: null, order: 0 },
			{ gameId: "b", entity: "organization:Capcom", role: "publisher", creditedAs: "CAPCOM Co., Ltd.", order: 0 },
		]);
	});

	it("credits the same entity as developer and publisher", () => {
		const rows = toGameRows([game({ id: "a" })], mapping);
		expect(rows.credits.map(({ role, entity }) => [role, entity])).toEqual([
			["developer", "valve"],
			["publisher", "valve"],
		]);
	});

	it("maps the plays, a play without auto being manual", () => {
		const rows = toGameRows(
			[
				game({
					id: "a",
					plays: [
						{ id: "p1", date: "2026-01-24", duration: 30, created: "2026-01-24T00:00:00" },
						{
							id: "p2",
							date: "1900-01-01",
							duration: 600,
							origin: "steam",
							auto: true,
							catchUp: "unknown",
							created: "2026-11-16T19:06:15.130476074",
						},
					],
				}),
			],
			mapping,
		);
		expect(rows.plays).toEqual([
			{
				id: "p1",
				gameId: "a",
				date: "2026-01-24",
				duration: 30,
				comment: null,
				origin: null,
				auto: false,
				catchUp: null,
				createdAt: "2026-01-24T00:00:00",
			},
			{
				id: "p2",
				gameId: "a",
				date: "1900-01-01",
				duration: 600,
				comment: null,
				origin: "steam",
				auto: true,
				catchUp: "unknown",
				createdAt: "2026-11-16T19:06:15.130476074",
			},
		]);
	});

	it("refuses a game with links or a comment", () => {
		expect(() => toGameRows([game({ id: "a", comment: "top" })], mapping)).toThrow(/links or a comment/);
	});
});
