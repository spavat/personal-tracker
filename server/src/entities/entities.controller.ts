import type { z } from "zod";

import { Body, Controller, Get, Param, Post, Put, Query, SerializeOptions } from "@nestjs/common";
import {
	EntityCompletionItemSchema,
	type EntityCompletionList,
	EntityCompletionQuerystringRequestSchema,
	EntityListQuerystringRequestSchema,
	EntityListResponseSchema,
	EntityParamsRequestSchema,
	DeezerSuggestionsResponseSchema,
	type SaveEntityBody,
	SaveEntityBodyRequestSchema,
	SaveEntityResponseSchema,
	WikidataSuggestionsResponseSchema,
} from "@personal-tracker/shared/entity";

import { EntitiesService } from "./entities.service.js";

@Controller("entities")
export class EntitiesController {
	constructor(private readonly service: EntitiesService) {}

	@Get()
	@SerializeOptions({ schema: EntityListResponseSchema.element })
	list(
		@Query({ schema: EntityListQuerystringRequestSchema }) query: z.infer<
			typeof EntityListQuerystringRequestSchema
		>,
	) {
		return this.service.list(query);
	}

	// the entities to complete: of kind `unknown`, or without portrait
	@Get("completion")
	@SerializeOptions({ schema: EntityCompletionItemSchema })
	completion(@Query({ schema: EntityCompletionQuerystringRequestSchema }) { list }: { list: EntityCompletionList }) {
		return this.service.completion(list);
	}

	// pictures found for the entity's name: Deezer artists, Wikidata items with an image
	@Get(":id/picture-suggestions/deezer")
	@SerializeOptions({ schema: DeezerSuggestionsResponseSchema.element })
	deezerSuggestions(@Param({ schema: EntityParamsRequestSchema }) { id }: { id: string }) {
		return this.service.deezerSuggestions(id);
	}

	@Get(":id/picture-suggestions/wikidata")
	@SerializeOptions({ schema: WikidataSuggestionsResponseSchema.element })
	wikidataSuggestions(@Param({ schema: EntityParamsRequestSchema }) { id }: { id: string }) {
		return this.service.wikidataSuggestions(id);
	}

	// the portrait can be sent as a base64 data URI, within the 15mb JSON limit
	@Post()
	@SerializeOptions({ schema: SaveEntityResponseSchema })
	create(@Body({ schema: SaveEntityBodyRequestSchema }) body: SaveEntityBody) {
		return this.service.create(body);
	}

	@Put(":id")
	@SerializeOptions({ schema: SaveEntityResponseSchema })
	update(
		@Param({ schema: EntityParamsRequestSchema }) { id }: { id: string },
		@Body({ schema: SaveEntityBodyRequestSchema }) body: SaveEntityBody,
	) {
		return this.service.update(id, body);
	}
}
