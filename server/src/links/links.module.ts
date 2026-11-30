import { Module } from "@nestjs/common";

import { DatabaseModule } from "../database/database.module.js";
import { LinksController } from "./links.controller.js";
import { LinksRepository } from "./links.repository.js";
import { LinksService } from "./links.service.js";

// Links between any two nodes (core.link), see .scratch/links/spec.md
@Module({
	imports: [DatabaseModule],
	controllers: [LinksController],
	providers: [LinksRepository, LinksService],
})
export class LinksModule {}
