import { describe, expect, it } from "vitest";

import type { Tx } from "./node.query.js";

import { makeFakeDrizzle } from "../test-support/fake-drizzle.js";
import { changeEntityKind, createEntity, createNode } from "./node.query.js";
import {
	coreEntity,
	coreEntityGroup,
	coreEntityOrganization,
	coreEntityPerson,
	coreEntityUnknown,
	coreEntityWork,
	coreNode,
} from "./schema.js";

const ID = "0b9c1a2e-5d3f-4c8a-9e7b-1f2a3b4c5d6e";

function fakeTx() {
	const { db } = makeFakeDrizzle({
		builderResult: [{ id: ID, kind: "person", name: "Lewis Carroll", sortName: null }],
	});
	return { tx: db as unknown as Tx, db };
}

describe("createNode", () => {
	it("inserts a node and returns its id", async () => {
		const { tx, db } = fakeTx();
		expect(await createNode(tx, { type: "book", label: "Alice" })).toBe(ID);
		expect(db.insert).toHaveBeenCalledWith(coreNode);
	});
});

describe("createEntity", () => {
	it("inserts the node, the entity, then the subtype row of its kind", async () => {
		const { tx, db } = fakeTx();
		const entity = await createEntity(tx, { kind: "person", name: "Lewis Carroll" });
		expect(entity).toEqual({ id: ID, kind: "person", name: "Lewis Carroll", sortName: null, medium: null });
		expect(db.insert.mock.calls.map((call: unknown[]) => call[0])).toEqual([
			coreNode,
			coreEntity,
			coreEntityPerson,
		]);
	});

	it.each([
		["group", coreEntityGroup],
		["organization", coreEntityOrganization],
		["work", coreEntityWork],
		["unknown", coreEntityUnknown],
	] as const)("uses the %s subtype table", async (kind, table) => {
		const { tx, db } = fakeTx();
		await createEntity(tx, { kind, name: "Folio" });
		expect(db.insert).toHaveBeenLastCalledWith(table);
	});

	it("keeps a work's medium, and drops it for another kind", async () => {
		expect(await createEntity(fakeTx().tx, { kind: "work", name: "Wicked", medium: "show" })).toMatchObject({
			medium: "show",
		});
		expect(await createEntity(fakeTx().tx, { kind: "person", name: "Wicked", medium: "show" })).toMatchObject({
			medium: null,
		});
	});
});

describe("changeEntityKind", () => {
	it("replaces the subtype row: the former one goes before the kind changes", async () => {
		const { tx, db } = fakeTx();
		await changeEntityKind(tx, ID, "person", "work", "movie");
		expect(db.delete).toHaveBeenCalledWith(coreEntityPerson);
		expect(db.update).toHaveBeenCalledWith(coreEntity);
		expect(db.insert).toHaveBeenCalledWith(coreEntityWork);
		expect(db.delete.mock.invocationCallOrder[0]).toBeLessThan(db.update.mock.invocationCallOrder[0]);
		expect(db.update.mock.invocationCallOrder[0]).toBeLessThan(db.insert.mock.invocationCallOrder[0]);
	});
});
