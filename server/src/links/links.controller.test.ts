import { afterEach, describe, expect, it } from "vitest";

import { makeFakeDrizzle } from "../test-support/fake-drizzle.js";
import { buildTestApp } from "../test-support/test-app.js";
import { LinksModule } from "./links.module.js";

const OWNER = { user: { id: "owner" }, session: { id: "session" } };
const NODE_ID = "00000000-0000-4000-8000-000000000001";
const TARGET_ID = "00000000-0000-4000-8000-000000000002";
// every builder chain of the fake resolves to this row: the node exists, the target too, and it reads as a link
const LINK_ROW = {
	id: TARGET_ID,
	label: "sujet",
	detail: null,
	node: { id: TARGET_ID, type: "book", label: "Germinal", subtitle: null, parentId: null },
};

async function buildApp(builderResult: unknown, session: unknown = OWNER) {
	const { db } = makeFakeDrizzle({ builderResult });
	const app = await buildTestApp(LinksModule, { drizzle: db, session });
	return { app, db };
}

describe("links routes", () => {
	let ctx: Awaited<ReturnType<typeof buildApp>>;

	afterEach(async () => {
		await ctx.app.close();
	});

	const url = `/nodes/${NODE_ID}/links`;
	const links = [{ toNodeId: TARGET_ID, label: " sujet ", detail: "" }];

	it("PUT replaces the outgoing links in one transaction and answers them", async () => {
		ctx = await buildApp([LINK_ROW]);
		const res = await ctx.app.inject({ method: "PUT", url, payload: { links } });
		expect(res.statusCode).toBe(200);
		expect(res.json()).toEqual([LINK_ROW]);
		expect(ctx.db.transaction).toHaveBeenCalledTimes(1);
		expect(ctx.db.delete).toHaveBeenCalledTimes(1);
		expect(ctx.db.insert).toHaveBeenCalledTimes(1);
	});

	it("PUT with an empty list only deletes", async () => {
		ctx = await buildApp([LINK_ROW]);
		expect((await ctx.app.inject({ method: "PUT", url, payload: { links: [] } })).statusCode).toBe(200);
		expect(ctx.db.delete).toHaveBeenCalledTimes(1);
		expect(ctx.db.insert).not.toHaveBeenCalled();
	});

	it("PUT 404s for an unknown node, without changing anything", async () => {
		ctx = await buildApp([]);
		const res = await ctx.app.inject({ method: "PUT", url, payload: { links } });
		expect(res.statusCode).toBe(404);
		expect(res.json()).toMatchObject({ code: "not_found", params: { resource: "node" } });
		expect(ctx.db.delete).not.toHaveBeenCalled();
	});

	it("PUT refuses a link to the node itself (400)", async () => {
		ctx = await buildApp([LINK_ROW]);
		const payload = { links: [{ toNodeId: NODE_ID, label: "sujet" }] };
		const res = await ctx.app.inject({ method: "PUT", url, payload });
		expect(res.statusCode).toBe(400);
		expect(res.json()).toMatchObject({ code: "link.self" });
	});

	it("PUT refuses an empty label (400)", async () => {
		ctx = await buildApp([LINK_ROW]);
		const payload = { links: [{ toNodeId: TARGET_ID, label: "  " }] };
		expect((await ctx.app.inject({ method: "PUT", url, payload })).statusCode).toBe(400);
		expect(ctx.db.delete).not.toHaveBeenCalled();
	});

	it("PUT is owner only (401 for a visitor)", async () => {
		ctx = await buildApp([LINK_ROW], null);
		expect((await ctx.app.inject({ method: "PUT", url, payload: { links } })).statusCode).toBe(401);
		expect(ctx.db.delete).not.toHaveBeenCalled();
	});

	it("GET /nodes/:id/links is public: outgoing and incoming", async () => {
		ctx = await buildApp([LINK_ROW], null);
		const res = await ctx.app.inject({ method: "GET", url });
		expect(res.statusCode).toBe(200);
		expect(res.json()).toEqual({ outgoing: [LINK_ROW], incoming: [LINK_ROW] });
	});

	it("GET /nodes/:id/links 404s for an unknown node", async () => {
		ctx = await buildApp([]);
		const res = await ctx.app.inject({ method: "GET", url });
		expect(res.statusCode).toBe(404);
		expect(res.json()).toMatchObject({ code: "not_found", params: { resource: "node" } });
	});

	it("GET /nodes/:id/links rejects an id that is not a uuid", async () => {
		ctx = await buildApp([]);
		expect((await ctx.app.inject({ method: "GET", url: "/nodes/abc/links" })).statusCode).toBe(400);
	});

	it("GET /nodes searches the nodes of a type", async () => {
		ctx = await buildApp([LINK_ROW.node]);
		const res = await ctx.app.inject({ method: "GET", url: "/nodes?q=germ&type=book" });
		expect(res.statusCode).toBe(200);
		expect(res.json()).toEqual([LINK_ROW.node]);
	});

	it("GET /nodes refuses an unknown type (400) and a visitor (401)", async () => {
		ctx = await buildApp([]);
		expect((await ctx.app.inject({ method: "GET", url: "/nodes?type=movie" })).statusCode).toBe(400);
		await ctx.app.close();
		ctx = await buildApp([], null);
		expect((await ctx.app.inject({ method: "GET", url: "/nodes" })).statusCode).toBe(401);
	});

	it("GET /links/labels lists the labels", async () => {
		ctx = await buildApp([{ label: "adaptation" }, { label: "sujet" }]);
		const res = await ctx.app.inject({ method: "GET", url: "/links/labels" });
		expect(res.statusCode).toBe(200);
		expect(res.json()).toEqual(["adaptation", "sujet"]);
	});
});
