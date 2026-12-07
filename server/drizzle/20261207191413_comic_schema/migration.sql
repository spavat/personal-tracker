CREATE SCHEMA "comic";
--> statement-breakpoint
CREATE TYPE "comic"."demographic" AS ENUM('shonen', 'seinen', 'shojo', 'josei', 'kodomo');--> statement-breakpoint
CREATE TYPE "comic"."edition_contributor_role" AS ENUM('translator');--> statement-breakpoint
CREATE TYPE "comic"."edition_format" AS ENUM('print', 'digital', 'scan');--> statement-breakpoint
CREATE TYPE "comic"."kind" AS ENUM('manga', 'comic', 'bd', 'webtoon');--> statement-breakpoint
CREATE TYPE "comic"."reading_unit" AS ENUM('volume', 'chapter', 'issue', 'episode');--> statement-breakpoint
CREATE TYPE "comic"."status" AS ENUM('in-progress', 'complete', 'abandoned');--> statement-breakpoint
CREATE TYPE "comic"."work_contributor_role" AS ENUM('author', 'writer', 'artist', 'colorist');--> statement-breakpoint
ALTER TYPE "core"."node_type" ADD VALUE 'comic_work';--> statement-breakpoint
ALTER TYPE "core"."node_type" ADD VALUE 'comic_series';--> statement-breakpoint
CREATE TABLE "comic"."edition" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"work_id" uuid NOT NULL,
	"title" text,
	"name" text,
	"language" text NOT NULL,
	"publisher_id" uuid,
	"format" "comic"."edition_format",
	"platform" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "comic"."edition_contributor" (
	"edition_id" uuid,
	"entity_id" uuid,
	"role" "comic"."edition_contributor_role",
	"credited_as" text,
	"order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "edition_contributor_pkey" PRIMARY KEY("edition_id","entity_id","role")
);
--> statement-breakpoint
CREATE TABLE "comic"."reading" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"edition_id" uuid NOT NULL,
	"unit" "comic"."reading_unit" NOT NULL,
	"number" text NOT NULL,
	"title" text,
	"date" date NOT NULL,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "comic"."series" (
	"id" uuid PRIMARY KEY,
	"title" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "comic"."series_item" (
	"series_id" uuid,
	"position" integer,
	"position_label" text,
	"work_id" uuid,
	"child_series_id" uuid,
	CONSTRAINT "series_item_pkey" PRIMARY KEY("series_id","position"),
	CONSTRAINT "series_item_series_id_work_id_key" UNIQUE("series_id","work_id"),
	CONSTRAINT "series_item_series_id_child_series_id_key" UNIQUE("series_id","child_series_id"),
	CONSTRAINT "series_item_one_kind_check" CHECK (num_nonnulls("work_id", "child_series_id") = 1)
);
--> statement-breakpoint
CREATE TABLE "comic"."work" (
	"id" uuid PRIMARY KEY,
	"kind" "comic"."kind" NOT NULL,
	"title" text NOT NULL,
	"alt_title" text,
	"demographic" "comic"."demographic",
	"genres" text[] DEFAULT '{}'::text[] NOT NULL,
	"status" "comic"."status" NOT NULL,
	"publisher_id" uuid,
	"links" jsonb DEFAULT '[]' NOT NULL,
	CONSTRAINT "work_demographic_manga_check" CHECK ("demographic" is null or "kind" = 'manga')
);
--> statement-breakpoint
CREATE TABLE "comic"."work_contributor" (
	"work_id" uuid,
	"entity_id" uuid,
	"role" "comic"."work_contributor_role",
	"credited_as" text,
	"order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "work_contributor_pkey" PRIMARY KEY("work_id","entity_id","role")
);
--> statement-breakpoint
CREATE INDEX "edition_work_id_index" ON "comic"."edition" ("work_id");--> statement-breakpoint
CREATE INDEX "edition_publisher_id_index" ON "comic"."edition" ("publisher_id");--> statement-breakpoint
CREATE INDEX "edition_contributor_entity_id_index" ON "comic"."edition_contributor" ("entity_id");--> statement-breakpoint
CREATE INDEX "reading_edition_id_index" ON "comic"."reading" ("edition_id");--> statement-breakpoint
CREATE INDEX "reading_date_index" ON "comic"."reading" ("date");--> statement-breakpoint
CREATE INDEX "series_item_work_id_index" ON "comic"."series_item" ("work_id");--> statement-breakpoint
CREATE INDEX "series_item_child_series_id_index" ON "comic"."series_item" ("child_series_id");--> statement-breakpoint
CREATE INDEX "work_publisher_id_index" ON "comic"."work" ("publisher_id");--> statement-breakpoint
CREATE INDEX "work_contributor_entity_id_index" ON "comic"."work_contributor" ("entity_id");--> statement-breakpoint
ALTER TABLE "comic"."edition" ADD CONSTRAINT "edition_work_id_work_id_fkey" FOREIGN KEY ("work_id") REFERENCES "comic"."work"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "comic"."edition" ADD CONSTRAINT "edition_publisher_id_entity_id_fkey" FOREIGN KEY ("publisher_id") REFERENCES "core"."entity"("id");--> statement-breakpoint
ALTER TABLE "comic"."edition_contributor" ADD CONSTRAINT "edition_contributor_edition_id_edition_id_fkey" FOREIGN KEY ("edition_id") REFERENCES "comic"."edition"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "comic"."edition_contributor" ADD CONSTRAINT "edition_contributor_entity_id_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "core"."entity"("id");--> statement-breakpoint
ALTER TABLE "comic"."reading" ADD CONSTRAINT "reading_edition_id_edition_id_fkey" FOREIGN KEY ("edition_id") REFERENCES "comic"."edition"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "comic"."series" ADD CONSTRAINT "series_id_node_id_fkey" FOREIGN KEY ("id") REFERENCES "core"."node"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "comic"."series_item" ADD CONSTRAINT "series_item_series_id_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "comic"."series"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "comic"."series_item" ADD CONSTRAINT "series_item_work_id_work_id_fkey" FOREIGN KEY ("work_id") REFERENCES "comic"."work"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "comic"."series_item" ADD CONSTRAINT "series_item_child_series_id_series_id_fkey" FOREIGN KEY ("child_series_id") REFERENCES "comic"."series"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "comic"."work" ADD CONSTRAINT "work_id_node_id_fkey" FOREIGN KEY ("id") REFERENCES "core"."node"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "comic"."work" ADD CONSTRAINT "work_publisher_id_entity_id_fkey" FOREIGN KEY ("publisher_id") REFERENCES "core"."entity"("id");--> statement-breakpoint
ALTER TABLE "comic"."work_contributor" ADD CONSTRAINT "work_contributor_work_id_work_id_fkey" FOREIGN KEY ("work_id") REFERENCES "comic"."work"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "comic"."work_contributor" ADD CONSTRAINT "work_contributor_entity_id_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "core"."entity"("id");