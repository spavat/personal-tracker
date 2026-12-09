import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, SerializeOptions } from "@nestjs/common";
import {
	CreateWorkRequestSchema,
	type CreateWorkRequest,
	EditionParamsSchema,
	EditionSchema,
	EntityWorksParamsRequestSchema,
	EntityWorksResponseSchema,
	ReadingParamsSchema,
	ReadingSchema,
	ReportRequestSchema,
	ReportResponseSchema,
	SaveEditionRequestSchema,
	type SaveEditionRequest,
	SaveReadingRequestSchema,
	type SaveReadingRequest,
	SaveSeriesRequestSchema,
	type SaveSeriesRequest,
	SaveWorkRequestSchema,
	type SaveWorkRequest,
	SeriesDetailsSchema,
	SeriesParamsSchema,
	SeriesSchema,
	WorkListRequestSchema,
	WorkOverviewSchema,
	WorkParamsSchema,
	WorkSchema,
} from "@personal-tracker/shared/comic";

import { Public } from "../auth/public.decorator.js";
import { ComicService, type WorkListQuery } from "./comic.service.js";

@Controller("comic")
export class ComicController {
	constructor(private readonly service: ComicService) {}

	@Get("works")
	@Public()
	@SerializeOptions({ schema: WorkOverviewSchema })
	list(@Query({ schema: WorkListRequestSchema }) query: WorkListQuery) {
		return this.service.list(query);
	}

	@Get("works/:id")
	@Public()
	@SerializeOptions({ schema: WorkSchema })
	get(@Param({ schema: WorkParamsSchema }) { id }: { id: string }) {
		return this.service.get(id);
	}

	// the work, with an optional first edition and a first reading on it
	@Post("works")
	@SerializeOptions({ schema: WorkSchema })
	create(@Body({ schema: CreateWorkRequestSchema }) body: CreateWorkRequest) {
		return this.service.create(body);
	}

	@Put("works/:id")
	@SerializeOptions({ schema: WorkSchema })
	update(
		@Param({ schema: WorkParamsSchema }) { id }: { id: string },
		@Body({ schema: SaveWorkRequestSchema }) work: SaveWorkRequest,
	) {
		return this.service.update(id, work);
	}

	@Post("works/:id/editions")
	@SerializeOptions({ schema: EditionSchema })
	createEdition(
		@Param({ schema: WorkParamsSchema }) { id }: { id: string },
		@Body({ schema: SaveEditionRequestSchema }) edition: SaveEditionRequest,
	) {
		return this.service.saveEdition(id, edition);
	}

	@Put("works/:id/editions/:editionId")
	@SerializeOptions({ schema: EditionSchema })
	updateEdition(
		@Param({ schema: EditionParamsSchema }) { id, editionId }: { id: string; editionId: string },
		@Body({ schema: SaveEditionRequestSchema }) edition: SaveEditionRequest,
	) {
		return this.service.saveEdition(id, edition, editionId);
	}

	// 409 when it has readings
	@Delete("works/:id/editions/:editionId")
	@HttpCode(204)
	async deleteEdition(@Param({ schema: EditionParamsSchema }) { id, editionId }: { id: string; editionId: string }) {
		await this.service.deleteEdition(id, editionId);
	}

	@Post("works/:id/readings")
	@SerializeOptions({ schema: ReadingSchema })
	createReading(
		@Param({ schema: WorkParamsSchema }) { id }: { id: string },
		@Body({ schema: SaveReadingRequestSchema }) reading: SaveReadingRequest,
	) {
		return this.service.createReading(id, reading);
	}

	@Put("works/:id/readings/:readingId")
	@SerializeOptions({ schema: ReadingSchema })
	updateReading(
		@Param({ schema: ReadingParamsSchema }) { id, readingId }: { id: string; readingId: string },
		@Body({ schema: SaveReadingRequestSchema }) reading: SaveReadingRequest,
	) {
		return this.service.updateReading(id, readingId, reading);
	}

	@Delete("works/:id/readings/:readingId")
	@HttpCode(204)
	async deleteReading(@Param({ schema: ReadingParamsSchema }) { id, readingId }: { id: string; readingId: string }) {
		await this.service.deleteReading(id, readingId);
	}

	// a year's wrapped (owner only)
	@Get("report")
	@SerializeOptions({ schema: ReportResponseSchema })
	report(@Query({ schema: ReportRequestSchema }) period: { from: string; to: string }) {
		return this.service.report(period);
	}

	// the works an entity is credited on, by role (its page in the directory)
	@Get("entities/:entityId")
	@Public()
	@SerializeOptions({ schema: EntityWorksResponseSchema.element })
	getEntityWorks(@Param({ schema: EntityWorksParamsRequestSchema }) { entityId }: { entityId: string }) {
		return this.service.getEntityWorks(entityId);
	}

	// --- series (public, like the works) ---

	@Get("series")
	@Public()
	@SerializeOptions({ schema: SeriesSchema })
	listSeries() {
		return this.service.listSeries();
	}

	@Get("series/:id")
	@Public()
	@SerializeOptions({ schema: SeriesDetailsSchema })
	getSeries(@Param({ schema: SeriesParamsSchema }) { id }: { id: string }) {
		return this.service.getSeries(id);
	}

	@Post("series")
	@SerializeOptions({ schema: SeriesDetailsSchema })
	createSeries(@Body({ schema: SaveSeriesRequestSchema }) series: SaveSeriesRequest) {
		return this.service.saveSeries(series);
	}

	@Put("series/:id")
	@SerializeOptions({ schema: SeriesDetailsSchema })
	updateSeries(
		@Param({ schema: SeriesParamsSchema }) { id }: { id: string },
		@Body({ schema: SaveSeriesRequestSchema }) series: SaveSeriesRequest,
	) {
		return this.service.saveSeries(series, id);
	}

	@Delete("series/:id")
	@HttpCode(204)
	async deleteSeries(@Param({ schema: SeriesParamsSchema }) { id }: { id: string }) {
		await this.service.deleteSeries(id);
	}
}
