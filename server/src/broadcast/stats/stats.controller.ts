import { Controller, Get, Query, SerializeOptions } from "@nestjs/common";
import {
	FortnightStatsResponseSchema,
	ReportRequestSchema,
	ReportResponseSchema,
	StatsArrayResponseSchema,
	StatsRequestSchema,
} from "@personal-tracker/shared/broadcast";

import { Public } from "../../auth/public.decorator.js";
import { type StatsQuery, StatsService } from "./stats.service.js";

@Controller()
export class StatsController {
	constructor(private readonly service: StatsService) {}

	@Get()
	@Public()
	@SerializeOptions({ schema: StatsArrayResponseSchema })
	stats(@Query({ schema: StatsRequestSchema }) query: StatsQuery) {
		return this.service.stats(query);
	}

	// the reports module's wrapped: owner only, like the book and show reports
	@Get("report")
	@SerializeOptions({ schema: ReportResponseSchema })
	report(@Query({ schema: ReportRequestSchema }) query: StatsQuery) {
		return this.service.report(query);
	}

	@Get("fortnight")
	@Public()
	@SerializeOptions({ schema: FortnightStatsResponseSchema.element })
	fortnight() {
		return this.service.fortnight();
	}
}
