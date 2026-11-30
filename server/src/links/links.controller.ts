import { Body, Controller, Get, Param, Put, Query, SerializeOptions } from "@nestjs/common";
import {
	LinkLabelsResponseSchema,
	NodeLinksResponseSchema,
	NodeParamsRequestSchema,
	type NodeSearchQuerystringRequest,
	NodeSearchQuerystringRequestSchema,
	NodeSearchResponseSchema,
	type SaveNodeLinksBody,
	SaveNodeLinksBodyRequestSchema,
	SaveNodeLinksResponseSchema,
} from "@personal-tracker/shared/link";

import { Public } from "../auth/public.decorator.js";
import { LinksService } from "./links.service.js";

@Controller()
export class LinksController {
	constructor(private readonly service: LinksService) {}

	// the node picker
	@Get("nodes")
	@SerializeOptions({ schema: NodeSearchResponseSchema.element })
	searchNodes(@Query({ schema: NodeSearchQuerystringRequestSchema }) query: NodeSearchQuerystringRequest) {
		return this.service.searchNodes(query);
	}

	@Get("nodes/:id/links")
	@Public()
	@SerializeOptions({ schema: NodeLinksResponseSchema })
	findNodeLinks(@Param({ schema: NodeParamsRequestSchema }) { id }: { id: string }) {
		return this.service.findNodeLinks(id);
	}

	@Put("nodes/:id/links")
	@SerializeOptions({ schema: SaveNodeLinksResponseSchema.element })
	saveNodeLinks(
		@Param({ schema: NodeParamsRequestSchema }) { id }: { id: string },
		@Body({ schema: SaveNodeLinksBodyRequestSchema }) body: SaveNodeLinksBody,
	) {
		return this.service.saveNodeLinks(id, body);
	}

	@Get("links/labels")
	@SerializeOptions({ schema: LinkLabelsResponseSchema.element })
	listLabels() {
		return this.service.listLabels();
	}
}
