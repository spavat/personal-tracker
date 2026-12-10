CREATE SCHEMA "game";
--> statement-breakpoint
CREATE TYPE "game"."catch_up" AS ENUM('last-session', 'acquired', 'last-achievement', 'unknown');--> statement-breakpoint
CREATE TYPE "game"."contributor_role" AS ENUM('developer', 'publisher', 'music', 'writer', 'director');--> statement-breakpoint
CREATE TYPE "game"."origin" AS ENUM('steam', 'steam-deck', 'gog', 'epic', 'battle-net', 'ubisoft-connect', 'riot', 'itch-io', 'executable', 'ps5', 'switch', 'other');--> statement-breakpoint
CREATE TYPE "game"."status" AS ENUM('in-progress', 'paused', 'complete', 'abandoned');--> statement-breakpoint
ALTER TYPE "core"."external_source" ADD VALUE 'steam';--> statement-breakpoint
ALTER TYPE "core"."external_source" ADD VALUE 'gog';--> statement-breakpoint
ALTER TYPE "core"."external_source" ADD VALUE 'epic';--> statement-breakpoint
ALTER TYPE "core"."external_source" ADD VALUE 'battleNet';--> statement-breakpoint
ALTER TYPE "core"."external_source" ADD VALUE 'ubisoftConnect';--> statement-breakpoint
ALTER TYPE "core"."node_type" ADD VALUE 'game';--> statement-breakpoint
CREATE TABLE "game"."game" (
	"id" uuid PRIMARY KEY,
	"name" text NOT NULL,
	"status" "game"."status",
	"capsule_key" text,
	"header_key" text
);
--> statement-breakpoint
CREATE TABLE "game"."game_contributor" (
	"game_id" uuid,
	"entity_id" uuid,
	"role" "game"."contributor_role",
	"credited_as" text,
	"order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "game_contributor_pkey" PRIMARY KEY("game_id","entity_id","role")
);
--> statement-breakpoint
CREATE TABLE "game"."play" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"game_id" uuid NOT NULL,
	"date" date NOT NULL,
	"duration" integer,
	"comment" text,
	"origin" "game"."origin",
	"auto" boolean DEFAULT false NOT NULL,
	"catch_up" "game"."catch_up",
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "game_contributor_entity_id_index" ON "game"."game_contributor" ("entity_id");--> statement-breakpoint
CREATE INDEX "play_game_id_index" ON "game"."play" ("game_id");--> statement-breakpoint
CREATE INDEX "play_date_index" ON "game"."play" ("date");--> statement-breakpoint
CREATE UNIQUE INDEX "play_auto_day_key" ON "game"."play" ("game_id","date","origin") WHERE "auto" AND "catch_up" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "play_auto_catch_up_key" ON "game"."play" ("game_id","origin") WHERE "auto" AND "catch_up" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "game"."game" ADD CONSTRAINT "game_id_node_id_fkey" FOREIGN KEY ("id") REFERENCES "core"."node"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "game"."game_contributor" ADD CONSTRAINT "game_contributor_game_id_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "game"."game"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "game"."game_contributor" ADD CONSTRAINT "game_contributor_entity_id_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "core"."entity"("id");--> statement-breakpoint
ALTER TABLE "game"."play" ADD CONSTRAINT "play_game_id_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "game"."game"("id") ON DELETE CASCADE;