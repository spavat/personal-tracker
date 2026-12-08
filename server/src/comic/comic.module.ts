import { Module } from "@nestjs/common";

import { DatabaseModule } from "../database/database.module.js";
import { StorageModule } from "../storage/storage.module.js";
import { ComicController } from "./comic.controller.js";
import { ComicRepository } from "./comic.repository.js";
import { ComicService } from "./comic.service.js";
import { CoverStorage } from "./cover.storage.js";

@Module({
	imports: [DatabaseModule, StorageModule],
	controllers: [ComicController],
	providers: [ComicService, ComicRepository, CoverStorage],
	// read by the calendar and the home page, the directory's merge and the images proxy (the cover key)
	exports: [ComicRepository],
})
export class ComicModule {}
