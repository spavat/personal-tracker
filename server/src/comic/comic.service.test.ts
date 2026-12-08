import type { SaveEditionRequest, SaveReadingRequest, SaveWorkRequest } from "@personal-tracker/shared/comic";

import { describe, expect, it, vi } from "vitest";

import type { ComicRepository } from "./comic.repository.js";
import type { CoverStorage } from "./cover.storage.js";

import { BadRequestError, ConflictError, NotFoundError } from "../common/errors.js";
import { ComicService } from "./comic.service.js";

const WORK: SaveWorkRequest = {
	kind: "manga",
	title: "One Piece",
	altTitle: null,
	demographic: "shonen",
	genres: [],
	status: "in-progress",
	publisherId: "p1",
	contributors: [{ role: "author", entityId: "a1", creditedAs: null }],
	links: [],
	cover: null,
};
const { cover: _cover, ...WORK_FIELDS } = WORK;
const OLD_KEY = "personal-tracker/comic/work/w1.old.avif";
const NEW_KEY = "personal-tracker/comic/work/w1.new.avif";
const EDITION: SaveEditionRequest = {
	title: null,
	name: null,
	language: "fr",
	publisherId: null,
	format: "digital",
	platform: "MangaPlus",
	translators: [{ entityId: "t1", creditedAs: null }],
};
const READING: SaveReadingRequest = {
	editionId: "e1",
	unit: "chapter",
	number: "1101",
	title: null,
	date: "2026-05-10",
	tags: [],
};

// One Piece: 1. One Piece (manga), 2. Spin-offs (1. One Piece Colored)
const SERIES = [
	{ id: "spin-offs", title: "Spin-offs" },
	{ id: "one-piece", title: "One Piece" },
];
const SERIES_ITEMS = [
	{ seriesId: "one-piece", position: 1, positionLabel: "1", memberId: "op", childSeriesId: null },
	{ seriesId: "one-piece", position: 2, positionLabel: "2", memberId: null, childSeriesId: "spin-offs" },
	{ seriesId: "spin-offs", position: 1, positionLabel: "Colored", memberId: "op-colored", childSeriesId: null },
];

function build(overrides: Partial<Record<keyof ComicRepository, unknown>> = {}) {
	const defaults = {
		findAll: vi.fn(async () => []),
		findById: vi.fn(async (id: string) => ({ id, editions: [{ id: "e1" }] })),
		insertWork: vi.fn(async () => undefined),
		updateWork: vi.fn(async () => true),
		findCoverKey: vi.fn(async (): Promise<string | null | undefined> => null),
		countEntities: vi.fn(async (ids: string[]) => new Set(ids).size),
		findEdition: vi.fn(async () => ({ id: "e1", nbReadings: 0 })),
		saveEdition: vi.fn(async () => true),
		deleteEdition: vi.fn(async () => undefined),
		insertReading: vi.fn(async () => ({ id: "r1" })),
		updateReading: vi.fn(async () => ({ id: "r1" })),
		deleteReading: vi.fn(async () => true),
		findAllSeries: vi.fn(async () => SERIES),
		findAllSeriesItems: vi.fn(async () => SERIES_ITEMS),
		findSeries: vi.fn(async (): Promise<{ id: string; title: string } | undefined> => undefined),
		countWorks: vi.fn(async (ids: string[]) => new Set(ids).size),
		countSeries: vi.fn(async (ids: string[]) => new Set(ids).size),
		saveSeries: vi.fn(async (): Promise<string | undefined> => "one-piece"),
		deleteSeries: vi.fn(async () => undefined),
	};
	const repo = { ...defaults, ...overrides } as typeof defaults;
	const covers = {
		isOwnUrl: (value: string) => value.startsWith("/images/comic/work/"),
		upload: vi.fn(async () => NEW_KEY),
		deleteObject: vi.fn(async () => undefined),
	};
	return {
		repo,
		covers,
		service: new ComicService(repo as unknown as ComicRepository, covers as unknown as CoverStorage),
	};
}

describe("ComicService", () => {
	it("lists by title by default", async () => {
		const { repo, service } = build();
		await service.list({ withReadings: false });
		expect(repo.findAll).toHaveBeenCalledWith(
			expect.objectContaining({ sortField: "title", sortDirection: "asc", withReadings: false }),
		);
	});

	it("404s on an unknown work", async () => {
		const { service } = build({ findById: vi.fn(async () => undefined) });
		await expect(service.get("w1")).rejects.toThrow(NotFoundError);
	});

	it("creates a work with its first edition (a new id) and its first reading", async () => {
		const { repo, service } = build();
		const { editionId: _, ...reading } = READING;
		await service.create({ work: WORK, edition: EDITION, reading });
		expect(repo.insertWork).toHaveBeenCalledWith(
			expect.any(String),
			{ ...WORK_FIELDS, coverKey: null },
			{
				edition: { ...EDITION, id: expect.any(String) },
				reading,
			},
		);
		// the persons, then the organization, of the work and of the edition
		expect(repo.countEntities.mock.calls).toEqual([
			[["a1"], ["person"]],
			[["p1"], ["organization"]],
			[["t1"], ["person"]],
			[[], ["organization"]],
		]);
	});

	it("refuses a credit on an unknown entity, or on one of another kind", async () => {
		const { repo, service } = build({ countEntities: vi.fn(async () => 0) });
		await expect(service.create({ work: WORK, edition: null, reading: null })).rejects.toThrow(BadRequestError);
		expect(repo.insertWork).not.toHaveBeenCalled();
	});

	it("404s on the update of an unknown work", async () => {
		const { repo, service } = build({ findCoverKey: vi.fn(async () => undefined) });
		await expect(service.update("w1", WORK)).rejects.toThrow(NotFoundError);
		expect(repo.updateWork).not.toHaveBeenCalled();
	});

	describe("cover", () => {
		it("uploads the cover of a new work under its id", async () => {
			const { repo, covers, service } = build();
			await service.create({
				work: { ...WORK, cover: "https://example.com/c.jpg" },
				edition: null,
				reading: null,
			});
			const [id, saved] = repo.insertWork.mock.calls[0] as unknown as [string, object];
			expect(covers.upload).toHaveBeenCalledWith(id, "https://example.com/c.jpg");
			expect(saved).toEqual({ ...WORK_FIELDS, coverKey: NEW_KEY });
		});

		it("drops the cover just uploaded when the new work isn't saved", async () => {
			const { covers, service } = build({ insertWork: vi.fn(async () => Promise.reject(new Error("db"))) });
			await expect(
				service.create({ work: { ...WORK, cover: "https://example.com/c.jpg" }, edition: null, reading: null }),
			).rejects.toThrow("db");
			expect(covers.deleteObject).toHaveBeenCalledWith(NEW_KEY);
		});

		it("keeps the cover when the form sends back the server's URL", async () => {
			const { repo, covers, service } = build({ findCoverKey: vi.fn(async () => OLD_KEY) });
			await service.update("w1", { ...WORK, cover: "/images/comic/work/w1?v=old" });
			expect(repo.updateWork).toHaveBeenCalledWith("w1", { ...WORK_FIELDS, coverKey: OLD_KEY });
			expect(covers.upload).not.toHaveBeenCalled();
			expect(covers.deleteObject).not.toHaveBeenCalled();
		});

		it("replaces the cover and deletes the former one", async () => {
			const { repo, covers, service } = build({ findCoverKey: vi.fn(async () => OLD_KEY) });
			await service.update("w1", { ...WORK, cover: "data:image/png;base64,AAAA" });
			expect(covers.upload).toHaveBeenCalledWith("w1", "data:image/png;base64,AAAA");
			expect(repo.updateWork).toHaveBeenCalledWith("w1", { ...WORK_FIELDS, coverKey: NEW_KEY });
			expect(covers.deleteObject).toHaveBeenCalledWith(OLD_KEY);
		});

		it("removes the cover", async () => {
			const { repo, covers, service } = build({ findCoverKey: vi.fn(async () => OLD_KEY) });
			await service.update("w1", WORK);
			expect(repo.updateWork).toHaveBeenCalledWith("w1", { ...WORK_FIELDS, coverKey: null });
			expect(covers.deleteObject).toHaveBeenCalledWith(OLD_KEY);
		});

		it("drops the new cover when the work disappeared meanwhile", async () => {
			const { covers, service } = build({
				findCoverKey: vi.fn(async () => OLD_KEY),
				updateWork: vi.fn(async () => false),
			});
			await expect(service.update("w1", { ...WORK, cover: "https://example.com/c.jpg" })).rejects.toThrow(
				NotFoundError,
			);
			expect(covers.deleteObject).toHaveBeenCalledWith(NEW_KEY);
			expect(covers.deleteObject).not.toHaveBeenCalledWith(OLD_KEY);
		});
	});

	it("saves a new edition, or an existing one, and answers it", async () => {
		const { repo, service } = build();
		await service.saveEdition("w1", EDITION, "e1");
		expect(repo.saveEdition).toHaveBeenCalledWith("w1", false, { ...EDITION, id: "e1" });
		await expect(
			build({ saveEdition: vi.fn(async () => false) }).service.saveEdition("w1", EDITION),
		).rejects.toThrow(NotFoundError);
	});

	it("refuses to delete an edition with readings", async () => {
		const { repo, service } = build({ findEdition: vi.fn(async () => ({ id: "e1", nbReadings: 2 })) });
		await expect(service.deleteEdition("w1", "e1")).rejects.toThrow(ConflictError);
		expect(repo.deleteEdition).not.toHaveBeenCalled();
		await expect(
			build({ findEdition: vi.fn(async () => undefined) }).service.deleteEdition("w1", "e1"),
		).rejects.toThrow(NotFoundError);
	});

	it("404s on a reading on an edition of another work", async () => {
		const { service } = build({ insertReading: vi.fn(async () => undefined) });
		await expect(service.createReading("w1", READING)).rejects.toThrow(NotFoundError);
	});

	it("only moves a reading to an edition of the same work", async () => {
		const { repo, service } = build({ findEdition: vi.fn(async () => undefined) });
		await expect(service.updateReading("w1", "r1", READING)).rejects.toThrow(BadRequestError);
		expect(repo.updateReading).not.toHaveBeenCalled();
		await expect(
			build({ updateReading: vi.fn(async () => undefined) }).service.updateReading("w1", "r1", READING),
		).rejects.toThrow(NotFoundError);
	});

	it("404s on the deletion of an unknown reading", async () => {
		const { service } = build({ deleteReading: vi.fn(async () => false) });
		await expect(service.deleteReading("w1", "r1")).rejects.toThrow(NotFoundError);
	});

	describe("getEntityWorks", () => {
		it("gives the works by role, in the roles' order, without the roles it has no work in", async () => {
			const { repo, service } = build({
				findEntityWorkIds: vi.fn(async () => [
					{ entityId: "a1", role: "publisher", ids: ["w2"] },
					{ entityId: "a1", role: "author", ids: ["w1", "w2"] },
				]),
				findAll: vi.fn(async () => [{ id: "w1" }, { id: "w2" }]),
			});
			expect(await service.getEntityWorks("a1")).toEqual([
				{ role: "author", works: [{ id: "w1" }, { id: "w2" }] },
				{ role: "publisher", works: [{ id: "w2" }] },
			]);
			// each work read once
			expect(repo.findAll).toHaveBeenCalledWith({ withReadings: true, workIds: ["w2", "w1"] });
		});

		it("reads no work without credit", async () => {
			const { repo, service } = build({ findEntityWorkIds: vi.fn(async () => []) });
			expect(await service.getEntityWorks("a1")).toEqual([]);
			expect(repo.findAll).not.toHaveBeenCalled();
		});
	});

	describe("series", () => {
		const series = {
			title: "One Piece",
			items: [
				{ kind: "work" as const, workId: "op", positionLabel: "1" },
				{ kind: "series" as const, seriesId: "spin-offs", positionLabel: "2" },
			],
		};

		it("lists the series with the works of their whole tree and their parents", async () => {
			const { service } = build();
			expect(await service.listSeries()).toEqual([
				{ id: "spin-offs", title: "Spin-offs", nbWorks: 1, parents: [{ id: "one-piece", title: "One Piece" }] },
				{ id: "one-piece", title: "One Piece", nbWorks: 2, parents: [] },
			]);
		});

		it("gives the tree, the works of every level loaded at once and numbered in reading order", async () => {
			const { repo, service } = build({
				findSeries: vi.fn(async () => ({ id: "one-piece", title: "One Piece" })),
				findAll: vi.fn(async () => [{ id: "op-colored" }, { id: "op" }]),
			});
			expect(await service.getSeries("one-piece")).toEqual({
				id: "one-piece",
				title: "One Piece",
				parents: [],
				items: [
					{ kind: "work", positionLabel: "1", readingOrder: 1, work: { id: "op" } },
					{
						kind: "series",
						positionLabel: "2",
						series: { id: "spin-offs", title: "Spin-offs" },
						items: [
							{ kind: "work", positionLabel: "Colored", readingOrder: 2, work: { id: "op-colored" } },
						],
					},
				],
			});
			expect(repo.findAll).toHaveBeenCalledWith({ withReadings: false, workIds: ["op", "op-colored"] });
		});

		it("404s on an unknown series", async () => {
			const { service } = build();
			await expect(service.getSeries("nope")).rejects.toThrow(NotFoundError);
			await expect(service.deleteSeries("nope")).rejects.toThrow(NotFoundError);
		});

		it("saves a series and gives it back", async () => {
			const { repo, service } = build({
				findSeries: vi.fn(async () => ({ id: "one-piece", title: "One Piece" })),
			});
			expect(await service.saveSeries(series)).toMatchObject({ id: "one-piece" });
			expect(repo.saveSeries).toHaveBeenCalledWith({ ...series, id: undefined });
		});

		it("refuses a work or a sub-series listed twice", async () => {
			const { repo, service } = build();
			for (const twice of series.items) {
				await expect(service.saveSeries({ ...series, items: [...series.items, twice] })).rejects.toThrow(
					BadRequestError,
				);
			}
			expect(repo.saveSeries).not.toHaveBeenCalled();
		});

		it("refuses an unknown work or sub-series", async () => {
			for (const unknown of ["countWorks", "countSeries"] as const) {
				const { service } = build({ [unknown]: vi.fn(async () => 0) });
				await expect(service.saveSeries(series)).rejects.toThrow(BadRequestError);
			}
		});

		it("refuses a series holding itself, through a sub-series", async () => {
			const { repo, service } = build();
			// Spin-offs holding One Piece, which holds it
			await expect(
				service.saveSeries(
					{ title: "Spin-offs", items: [{ kind: "series", seriesId: "one-piece", positionLabel: null }] },
					"spin-offs",
				),
			).rejects.toThrow(BadRequestError);
			expect(repo.saveSeries).not.toHaveBeenCalled();
		});

		it("404s on the update of an unknown series", async () => {
			const { service } = build({ saveSeries: vi.fn(async () => undefined) });
			await expect(service.saveSeries(series, "nope")).rejects.toThrow(NotFoundError);
		});
	});
});
