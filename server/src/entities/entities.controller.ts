import type { z } from "zod";

import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, SerializeOptions } from "@nestjs/common";
import {
	EntityCompletionItemSchema,
	type EntityCompletionList,
	EntityCompletionQuerystringRequestSchema,
	EntityListQuerystringRequestSchema,
	EntityListResponseSchema,
	EntityParamsRequestSchema,
	type PictureSource,
	PictureSuggestionsParamsRequestSchema,
	PictureSuggestionsQuerystringRequestSchema,
	PictureSuggestionsResponseSchema,
	type SaveEntityBody,
	SaveEntityBodyRequestSchema,
	SaveEntityResponseSchema,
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

	// by name, not by entity: a form searches the name as typed, before it is saved
	@Get("picture-suggestions/:source")
	@SerializeOptions({ schema: PictureSuggestionsResponseSchema.element })
	pictureSuggestions(
		@Param({ schema: PictureSuggestionsParamsRequestSchema }) { source }: { source: PictureSource },
		@Query({ schema: PictureSuggestionsQuerystringRequestSchema }) { name }: { name: string },
	) {
		return this.service.pictureSuggestions(source, name);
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

	@Delete(":id")
	@HttpCode(204)
	delete(@Param({ schema: EntityParamsRequestSchema }) { id }: { id: string }) {
		return this.service.delete(id);
	}
}
