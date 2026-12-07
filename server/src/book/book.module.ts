import { Module } from "@nestjs/common";
import { RouterModule } from "@nestjs/core";

import { ContextTagsModule } from "../context-tags/context-tags.module.js";
import { DatabaseModule } from "../database/database.module.js";
import { StorageModule } from "../storage/storage.module.js";
import { BookController } from "./book.controller.js";
import { BookRepository } from "./book.repository.js";
import { BookService } from "./book.service.js";
import { CoverStorage } from "./cover.storage.js";
import { BookLookupModule } from "./lookup/book-lookup.module.js";

@Module({
	// ContextTagsModule exports its repository: the report groups the chapter tags by tag group
	imports: [
		DatabaseModule,
		StorageModule,
		ContextTagsModule,
		BookLookupModule,
		RouterModule.register([
			{
				path: "book",
				module: BookModule,
				children: [{ path: "lookup", module: BookLookupModule }],
			},
		]),
	],
	controllers: [BookController],
	providers: [BookService, BookRepository, CoverStorage],
	// read by the images proxy (the cover key)
	exports: [BookRepository],
})
export class BookModule {}
