import { describe, expect, it, vi } from "vitest";

import type { LinksRepository } from "./links.repository.js";

import { BadRequestError, NotFoundError } from "../common/errors.js";
import { LinksService } from "./links.service.js";

const NODE_ID = "00000000-0000-4000-8000-000000000001";
const BOOK_ID = "00000000-0000-4000-8000-000000000002";
const SHOW_ID = "00000000-0000-4000-8000-000000000003";
const LINK_ID = "00000000-0000-4000-8000-000000000010";
const CREATED_AT = new Date("2026-11-01T10:00:00Z");

function build({
	nodeExists = true,
	nodeIds = [BOOK_ID, SHOW_ID],
	outgoing = [{ id: LINK_ID, createdAt: CREATED_AT }],
} = {}) {
	const repo = {
		nodeExists: vi.fn().mockResolvedValue(nodeExists),
		findNodeIds: vi.fn().mockResolvedValue(nodeIds),
		findOutgoingIds: vi.fn().mockResolvedValue(outgoing),
		findOutgoing: vi.fn().mockResolvedValue([]),
		findIncoming: vi.fn().mockResolvedValue([]),
		replaceOutgoing: vi.fn().mockResolvedValue(undefined),
	};
	return { repo, service: new LinksService(repo as unknown as LinksRepository) };
}

const link = (toNodeId: string, id?: string) => ({ id, toNodeId, label: "sujet", detail: null });

describe("LinksService.saveNodeLinks", () => {
	it("keeps the id and creation date of a kept link, creates the new ones", async () => {
		const { service, repo } = build();
		await service.saveNodeLinks(NODE_ID, { links: [link(BOOK_ID, LINK_ID), link(SHOW_ID)] });
		expect(repo.replaceOutgoing).toHaveBeenCalledWith(NODE_ID, [
			{ ...link(BOOK_ID, LINK_ID), createdAt: CREATED_AT },
			link(SHOW_ID),
		]);
	});

	it("allows two links to swap their targets", async () => {
		const other = "00000000-0000-4000-8000-000000000011";
		const { service, repo } = build({
			outgoing: [
				{ id: LINK_ID, createdAt: CREATED_AT },
				{ id: other, createdAt: CREATED_AT },
			],
		});
		await service.saveNodeLinks(NODE_ID, { links: [link(SHOW_ID, LINK_ID), link(BOOK_ID, other)] });
		expect(repo.replaceOutgoing).toHaveBeenCalled();
	});

	it("404s for an unknown node, before anything else", async () => {
		const { service, repo } = build({ nodeExists: false });
		await expect(service.saveNodeLinks(NODE_ID, { links: [] })).rejects.toBeInstanceOf(NotFoundError);
		expect(repo.replaceOutgoing).not.toHaveBeenCalled();
	});

	it.each([
		["a link to the node itself", [link(NODE_ID)], "link.self"],
		["a target twice", [link(BOOK_ID), link(BOOK_ID)], "duplicate_items"],
		["a link id twice", [link(BOOK_ID, LINK_ID), link(SHOW_ID, LINK_ID)], "duplicate_items"],
		["an unknown target", [link("00000000-0000-4000-8000-000000000099")], "invalid_reference"],
		[
			"a link that is not an outgoing one of the node",
			[link(BOOK_ID, "00000000-0000-4000-8000-000000000098")],
			"invalid_reference",
		],
	])("refuses %s (400), without changing anything", async (_, links, code) => {
		const { service, repo } = build();
		const error = await service.saveNodeLinks(NODE_ID, { links }).catch((e: unknown) => e);
		expect(error).toBeInstanceOf(BadRequestError);
		expect(error).toMatchObject({ code });
		expect(repo.replaceOutgoing).not.toHaveBeenCalled();
	});

	it("answers the saved outgoing links", async () => {
		const { service, repo } = build();
		repo.findOutgoing.mockResolvedValue(["saved"]);
		expect(await service.saveNodeLinks(NODE_ID, { links: [] })).toEqual(["saved"]);
	});
});

describe("LinksService.findNodeLinks", () => {
	it("answers both directions", async () => {
		const { service, repo } = build();
		repo.findOutgoing.mockResolvedValue(["out"]);
		repo.findIncoming.mockResolvedValue(["in"]);
		expect(await service.findNodeLinks(NODE_ID)).toEqual({ outgoing: ["out"], incoming: ["in"] });
	});

	it("404s for an unknown (or hidden) node", async () => {
		const { service } = build({ nodeExists: false });
		await expect(service.findNodeLinks(NODE_ID)).rejects.toBeInstanceOf(NotFoundError);
	});
});
