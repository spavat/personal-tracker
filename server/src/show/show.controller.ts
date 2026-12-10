import type { z } from "zod";

import { Controller, Get, Query, SerializeOptions } from "@nestjs/common";
import { SearchQSSchema } from "@personal-tracker/shared/common";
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
	search(@Query({ schema: SearchQSSchema }) { search }: z.infer<typeof SearchQSSchema>) {
		return this.service.search(search ?? "");
	}

	// the spectacle tags already used, for the spectacle form (not under /spectacles: /spectacles/:id)
	@Get("tags")
	@SerializeOptions({ schema: SpectacleTagsResponseSchema.element })
	getTags() {
		return this.service.getTags();
	}

	@Get("reports")
	@Public()
	@SerializeOptions({ schema: GetReportResponseSchema })
	report(@Query({ schema: GetReportQuerystringRequestSchema }) period: { from: string; to: string }) {
		return this.service.report(period);
	}
}
