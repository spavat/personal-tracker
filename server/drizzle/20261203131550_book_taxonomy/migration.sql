CREATE TYPE "reading"."book_type" AS ENUM('fiction', 'non-fiction');--> statement-breakpoint
ALTER TABLE "reading"."book" ADD COLUMN "type" "reading"."book_type";--> statement-breakpoint
ALTER TABLE "reading"."book" ADD COLUMN "genre" text;--> statement-breakpoint
ALTER TABLE "reading"."book" ADD COLUMN "subgenres" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "reading"."book" ADD COLUMN "tags" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "reading"."book" ADD CONSTRAINT "book_subgenres_need_genre_check" CHECK ("genre" is not null or cardinality("subgenres") = 0);