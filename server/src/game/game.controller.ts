import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, SerializeOptions } from "@nestjs/common";
import {
	DetailsGameParamsRequestSchema,
	EntityGamesParamsRequestSchema,
	GameDeleteParamsRequestSchema,
	type GameDeleteParamsRequestType,
	GameListQuerystringRequestSchema,
	GameParamsRequestSchema,
	GamePlayParamsRequestSchema,
	GamePlaySaveBodyRequestSchema,
	GamePlaySchema,
	GameReportRequestSchema,
	GameReportResponseSchema,
	type GamePlaySaveBodyRequestType,
	GameSaveBodyRequestSchema,
	GameSchema,
	GameTaxonomyResponseSchema,
	type GameSaveBodyRequestType,
	GameWithOverviewSchema,
	PlayListQuerystringRequestSchema,
	PlayListResponseSchema,
} from "@personal-tracker/shared/game";

import { Public } from "../auth/public.decorator.js";
import { type GameListQuery, GameService, type PlayListQuery } from "./game.service.js";

// Mounted at /game by GameModule's RouterModule path
@Controller()
export class GameController {
	constructor(private readonly service: GameService) {}

	@Get("games")
	@Public()
	@SerializeOptions({ schema: GameWithOverviewSchema })
	listGames(@Query({ schema: GameListQuerystringRequestSchema }) query: GameListQuery) {
		return this.service.listGames(query);
	}

	@Get("entities/:entityId")
	@Public()
	@SerializeOptions({ schema: GameWithOverviewSchema })
	listEntityGames(@Param({ schema: EntityGamesParamsRequestSchema }) { entityId }: { entityId: string }) {
		return this.service.listEntityGames(entityId);
	}

	@Get("plays")
	@Public()
	@SerializeOptions({ schema: PlayListResponseSchema.element })
	listPlays(@Query({ schema: PlayListQuerystringRequestSchema }) query: PlayListQuery) {
		return this.service.listPlays(query);
	}

	@Get("report")
	@Public()
	@SerializeOptions({ schema: GameReportResponseSchema })
	report(@Query({ schema: GameReportRequestSchema }) period: { from: string; to: string }) {
		return this.service.report(period);
	}

	// the genres and subgenres already used, for the game form (not under /games: /games/:id)
	@Get("taxonomy")
	@SerializeOptions({ schema: GameTaxonomyResponseSchema })
	getTaxonomy() {
		return this.service.getTaxonomy();
	}

	@Get("games/:id")
	@Public()
	@SerializeOptions({ schema: GameSchema })
	getGame(@Param({ schema: DetailsGameParamsRequestSchema }) { id }: { id: string }) {
		return this.service.getGame(id);
	}

	// the game, with an optional first play
	@Post("games")
	@SerializeOptions({ schema: GameSchema })
	create(@Body({ schema: GameSaveBodyRequestSchema }) body: GameSaveBodyRequestType) {
		return this.service.create(body);
	}

	@Put("games/:id")
	@SerializeOptions({ schema: GameSchema })
	update(
		@Param({ schema: GameParamsRequestSchema }) { id }: { id: string },
		@Body({ schema: GameSaveBodyRequestSchema }) body: GameSaveBodyRequestType,
	) {
		return this.service.update(id, body);
	}

	@Post("games/:gameId/plays")
	@SerializeOptions({ schema: GamePlaySchema })
	createPlay(
		@Param({ schema: GamePlayParamsRequestSchema }) { gameId }: { gameId: string },
		@Body({ schema: GamePlaySaveBodyRequestSchema }) play: GamePlaySaveBodyRequestType,
	) {
		return this.service.createPlay(gameId, play);
	}

	@Put("games/:gameId/plays/:playId")
	@SerializeOptions({ schema: GamePlaySchema })
	updatePlay(
		@Param({ schema: GameDeleteParamsRequestSchema }) { gameId, playId }: GameDeleteParamsRequestType,
		@Body({ schema: GamePlaySaveBodyRequestSchema }) play: GamePlaySaveBodyRequestType,
	) {
		return this.service.updatePlay(gameId, playId, play);
	}

	@Delete("games/:gameId/plays/:playId")
	@HttpCode(204)
	async deletePlay(
		@Param({ schema: GameDeleteParamsRequestSchema }) { gameId, playId }: GameDeleteParamsRequestType,
	) {
		await this.service.deletePlay(gameId, playId);
	}
}
