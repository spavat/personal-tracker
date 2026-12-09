import type {
	CreateWorkRequest,
	EntityWorksResponse,
	SaveEditionRequest,
	SaveReadingRequest,
	SaveSeriesRequest,
	SaveWorkRequest,
	SeriesDetails,
	WorkListRequestSchema,
} from "@personal-tracker/shared/comic";
import type { ErrorResource } from "@personal-tracker/shared/errors";
import type { z } from "zod";

import { Injectable, Logger } from "@nestjs/common";
import { EntityComicRoleSchema } from "@personal-tracker/shared/comic";
import { randomUUID } from "node:crypto";

import type { EntityKind } from "../database/node.query.js";

import { BadRequestError, ConflictError, NotFoundError } from "../common/errors.js";
import { buildSeriesTree, createsCycle, parentsOf, treeMemberIds } from "../common/series.entity.js";
import { buildReport } from "./comic.entity.js";
import { ComicRepository } from "./comic.repository.js";
import { CoverStorage } from "./cover.storage.js";

export type WorkListQuery = z.infer<typeof WorkListRequestSchema>;

@Injectable()
export class ComicService {
	private readonly logger = new Logger(ComicService.name);

	constructor(
		private readonly repo: ComicRepository,
		private readonly covers: CoverStorage,
	) {}

	list({ sort, from, to, search, withReadings }: WorkListQuery) {
		this.logger.log("list");
		const [sortField, sortDirection] = sort ?? ["title", "asc"];
		return this.repo.findAll({ search, from, to, withReadings, sortField, sortDirection });
	}

	// A year's wrapped: the period's readings counted by unit and weighed in chapter-equivalents
	async report({ from, to }: { from: string; to: string }) {
		this.logger.log("report");
		return buildReport(await this.repo.findReportReadings(from, to));
	}

	async get(id: string) {
		this.logger.log("get");
		return (await this.repo.findById(id)) ?? notFound("work");
	}

	// the work (as GET /works/:id gives it), with an optional first edition and a first reading on it
	async create({ work, edition, reading }: CreateWorkRequest) {
		this.logger.log("create");
		await this.assertWorkEntities(work);
		if (edition) {
			await this.assertEditionEntities(edition);
		}
		const id = randomUUID();
		const { cover, ...fields } = work;
		const coverKey = cover ? await this.covers.upload(id, cover) : null;
		try {
			await this.repo.insertWork(
				id,
				{ ...fields, coverKey },
				{ edition: edition && { ...edition, id: randomUUID() }, reading },
			);
		} catch (error) {
			// the cover just uploaded is of no use when the work isn't saved
			await this.dropNewCover(coverKey, null);
			throw error;
		}
		return this.get(id);
	}

	async update(id: string, work: SaveWorkRequest) {
		this.logger.log("update");
		await this.assertWorkEntities(work);
		const current = await this.repo.findCoverKey(id);
		if (current === undefined) {
			notFound("work");
		}
		const { cover, ...fields } = work;
		// the URL given by the server = unchanged, another source = new cover, null = no cover
		let coverKey = current;
		if (!cover) {
			coverKey = null;
		} else if (!this.covers.isOwnUrl(cover)) {
			coverKey = await this.covers.upload(id, cover);
		}
		let updated: boolean;
		try {
			updated = await this.repo.updateWork(id, { ...fields, coverKey });
		} catch (error) {
			await this.dropNewCover(coverKey, current);
			throw error;
		}
		if (!updated) {
			await this.dropNewCover(coverKey, current);
			notFound("work");
		}
		// the former cover was replaced or removed
		if (current && current !== coverKey) {
			await this.deleteCover(current);
		}
		return this.get(id);
	}

	// editionId: an update
	async saveEdition(workId: string, edition: SaveEditionRequest, editionId?: string) {
		this.logger.log("saveEdition");
		await this.assertEditionEntities(edition);
		const id = editionId ?? randomUUID();
		if (!(await this.repo.saveEdition(workId, !editionId, { ...edition, id }))) {
			notFound(editionId ? "edition" : "work");
		}
		return (await this.get(workId)).editions.find((e) => e.id === id) ?? notFound("edition");
	}

	async deleteEdition(workId: string, editionId: string) {
		this.logger.log("deleteEdition");
		const edition = await this.repo.findEdition(workId, editionId);
		if (!edition) {
			notFound("edition");
		}
		if (edition.nbReadings > 0) {
			throw new ConflictError("has_dependents", "the edition has readings", {
				resource: "edition",
				dependent: "readings",
			});
		}
		await this.repo.deleteEdition(workId, editionId);
	}

	async createReading(workId: string, reading: SaveReadingRequest) {
		this.logger.log("createReading");
		return (await this.repo.insertReading(workId, reading)) ?? notFound("edition");
	}

	async updateReading(workId: string, readingId: string, reading: SaveReadingRequest) {
		this.logger.log("updateReading");
		// the edition it moves to must be one of the work's
		if (!(await this.repo.findEdition(workId, reading.editionId))) {
			throw new BadRequestError("invalid_reference", "not an edition of the work", { resource: "edition" });
		}
		return (await this.repo.updateReading(workId, readingId, reading)) ?? notFound("reading");
	}

	async deleteReading(workId: string, readingId: string) {
		this.logger.log("deleteReading");
		if (!(await this.repo.deleteReading(workId, readingId))) {
			notFound("reading");
		}
	}

	// the works an entity is credited on, by title, the roles in the order of EntityComicRoleSchema
	async getEntityWorks(entityId: string): Promise<EntityWorksResponse> {
		this.logger.log("getEntityWorks");
		const credits = await this.repo.findEntityWorkIds(entityId);
		const workIds = [...new Set(credits.flatMap(({ ids }) => ids))];
		const works = workIds.length ? await this.repo.findAll({ withReadings: true, workIds }) : [];
		return EntityComicRoleSchema.options
			.map((role) => {
				const ids = new Set(credits.filter((credit) => credit.role === role).flatMap((credit) => credit.ids));
				return { role, works: works.filter((work) => ids.has(work.id)) };
			})
			.filter(({ works }) => works.length);
	}

	async listSeries() {
		this.logger.log("listSeries");
		const [series, items] = await Promise.all([this.repo.findAllSeries(), this.repo.findAllSeriesItems()]);
		const seriesById = new Map(series.map((item) => [item.id, item]));
		return series.map(({ id, title }) => ({
			id,
			title,
			nbWorks: treeMemberIds(id, items).length,
			parents: parentsOf(id, items, seriesById),
		}));
	}

	async getSeries(id: string): Promise<SeriesDetails> {
		this.logger.log("getSeries");
		const series = (await this.repo.findSeries(id)) ?? notFound("series");
		const [allSeries, items] = await Promise.all([this.repo.findAllSeries(), this.repo.findAllSeriesItems()]);
		const seriesById = new Map(allSeries.map((item) => [item.id, item]));
		const workIds = treeMemberIds(id, items);
		const works = workIds.length ? await this.repo.findAll({ withReadings: false, workIds }) : [];
		return {
			...series,
			parents: parentsOf(id, items, seriesById),
			items: buildSeriesTree(
				id,
				items,
				seriesById,
				new Map(works.map((work) => [work.id, work])),
				(work, positionLabel, readingOrder) => ({ kind: "work" as const, positionLabel, readingOrder, work }),
			),
		};
	}

	// seriesId: an update
	async saveSeries(series: SaveSeriesRequest, seriesId?: string) {
		this.logger.log("saveSeries");
		const workIds = series.items.flatMap((item) => (item.kind === "work" ? [item.workId] : []));
		const childIds = series.items.flatMap((item) => (item.kind === "series" ? [item.seriesId] : []));
		if (new Set(workIds).size !== workIds.length || new Set(childIds).size !== childIds.length) {
			throw new BadRequestError("duplicate_items", "an item is twice in the series", { resource: "series" });
		}
		if ((await this.repo.countWorks(workIds)) !== workIds.length) {
			throw new BadRequestError("invalid_reference", "unknown work", { resource: "work" });
		}
		if ((await this.repo.countSeries(childIds)) !== childIds.length) {
			throw new BadRequestError("invalid_reference", "unknown series", { resource: "series" });
		}
		// a new series is held by none: it can't be in its own tree
		if (seriesId && createsCycle(seriesId, childIds, await this.repo.findAllSeriesItems())) {
			throw new BadRequestError("cycle", "a series can't contain itself", { resource: "series" });
		}
		const id = (await this.repo.saveSeries({ ...series, id: seriesId })) ?? notFound("series");
		return this.getSeries(id);
	}

	async deleteSeries(id: string) {
		this.logger.log("deleteSeries");
		if (!(await this.repo.findSeries(id))) {
			notFound("series");
		}
		await this.repo.deleteSeries(id);
	}

	private async dropNewCover(coverKey: string | null, current: string | null) {
		if (coverKey && coverKey !== current) {
			await this.deleteCover(coverKey);
		}
	}

	// A cover left behind in S3 is harmless: its deletion never fails the request
	private async deleteCover(key: string) {
		try {
			await this.covers.deleteObject(key);
		} catch (error) {
			this.logger.warn(`cover not deleted (${key}): ${String(error)}`);
		}
	}

	private async assertWorkEntities({ contributors, publisherId }: SaveWorkRequest) {
		await this.assertEntities(
			contributors.map(({ entityId }) => entityId),
			"person",
		);
		await this.assertEntities(publisherId ? [publisherId] : [], "organization");
	}

	private async assertEditionEntities({ translators, publisherId }: SaveEditionRequest) {
		await this.assertEntities(
			translators.map(({ entityId }) => entityId),
			"person",
		);
		await this.assertEntities(publisherId ? [publisherId] : [], "organization");
	}

	// The credited entities must exist, with the kind the credit expects
	private async assertEntities(ids: string[], kind: EntityKind) {
		if ((await this.repo.countEntities(ids, [kind])) !== new Set(ids).size) {
			throw new BadRequestError("invalid_reference", "unknown entity", { resource: kind });
		}
	}
}

function notFound(resource: ErrorResource): never {
	throw new NotFoundError(resource);
}
