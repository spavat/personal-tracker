import { Module } from "@nestjs/common";

import { BookModule } from "../../book/book.module.js";
import { BroadcastSharedModule } from "../../broadcast/broadcast-shared.module.js";
import { ComicModule } from "../../comic/comic.module.js";
import { GameSharedModule } from "../../game/game-shared.module.js";
import { MusicModule } from "../../music/music.module.js";
import { ShowSharedModule } from "../../show/show-shared.module.js";
import { EntitiesModule } from "../entities.module.js";
import { DirectoryController } from "./directory.controller.js";
import { DirectoryService } from "./directory.service.js";

// Reads the credits of every module through the repository each one exports. Imported by AppModule, not by
// EntitiesModule: BookModule already imports EntitiesModule (through its lookup), that would be a cycle.
@Module({
	imports: [
		EntitiesModule,
		ShowSharedModule,
		BookModule,
		BroadcastSharedModule,
		ComicModule,
		MusicModule,
		GameSharedModule,
	],
	controllers: [DirectoryController],
	providers: [DirectoryService],
})
export class DirectoryModule {}
