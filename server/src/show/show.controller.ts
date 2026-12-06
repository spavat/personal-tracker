import type { z } from "zod";

import { Controller, Get, Query, SerializeOptions } from "@nestjs/common";
import { SearchQuerystringRequestSchema } from "@personal-tracker/shared/music";
import {
	GetReportQuerystringRequestSchema,
	GetReportResponseSchema,
	SearchResponseSchema,
	SpectacleTagsResponseSchema,
} from "@personal-tracker/shared/show";

import { Public } from "../auth/public.decorator.js";
import { ShowService } from "./show.service.js";

// Mounted at /show by ShowModule's RouterModule path
@Controller()
export class ShowController {
	constructor(private readonly service: ShowService) {}

	@Get("search")
	@Public()
	@SerializeOptions({ schema: SearchResponseSchema.element })
	search(
		@Query({ schema: SearchQuerystringRequestSchema }) { search }: z.infer<typeof SearchQuerystringRequestSchema>,
	) {
		return this.service.search(search ?? "");
	}

	// the spectacle tags already used, for the spectacle form (not under /spectacles: /spectacles/:id)
	@Get("tags")
	@SerializeOptions({ schema: SpectacleTagsResponseSchema.element })
	getTags() {
		return this.service.getTags();
	}

	@Get("reports")
	@SerializeOptions({ schema: GetReportResponseSchema })
	report(@Query({ schema: GetReportQuerystringRequestSchema }) period: { from: string; to: string }) {
		return this.service.report(period);
	}
}
