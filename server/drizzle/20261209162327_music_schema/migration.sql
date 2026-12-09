CREATE SCHEMA "music";
--> statement-breakpoint
CREATE TYPE "core"."entity_work_medium" AS ENUM('show', 'movie', 'game', 'series', 'compilation');--> statement-breakpoint
-- The migrator runs the pending migrations in one transaction, where a value added by ALTER TYPE … ADD VALUE
-- can't be used yet (entity_work's default and CHECK below): the type is recreated with it instead. The subtype FKs
-- on (id, kind), the subtype defaults and kind CHECKs depend on the type: dropped around the change, then restored.
ALTER TABLE "core"."entity_person" DROP CONSTRAINT "entity_person_entity_fkey";--> statement-breakpoint
ALTER TABLE "core"."entity_group" DROP CONSTRAINT "entity_group_entity_fkey";--> statement-breakpoint
ALTER TABLE "core"."entity_organization" DROP CONSTRAINT "entity_organization_entity_fkey";--> statement-breakpoint
ALTER TABLE "core"."entity_person" DROP CONSTRAINT "entity_person_kind_check";--> statement-breakpoint
ALTER TABLE "core"."entity_group" DROP CONSTRAINT "entity_group_kind_check";--> statement-breakpoint
ALTER TABLE "core"."entity_organization" DROP CONSTRAINT "entity_organization_kind_check";--> statement-breakpoint
ALTER TABLE "core"."entity_person" ALTER COLUMN "kind" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "core"."entity_group" ALTER COLUMN "kind" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "core"."entity_organization" ALTER COLUMN "kind" DROP DEFAULT;--> statement-breakpoint
ALTER TYPE "core"."entity_kind" RENAME TO "entity_kind_old";--> statement-breakpoint
CREATE TYPE "core"."entity_kind" AS ENUM('person', 'group', 'organization', 'work');--> statement-breakpoint
ALTER TABLE "core"."entity" ALTER COLUMN "kind" TYPE "core"."entity_kind" USING "kind"::text::"core"."entity_kind";--> statement-breakpoint
ALTER TABLE "core"."entity_person" ALTER COLUMN "kind" TYPE "core"."entity_kind" USING "kind"::text::"core"."entity_kind";--> statement-breakpoint
ALTER TABLE "core"."entity_group" ALTER COLUMN "kind" TYPE "core"."entity_kind" USING "kind"::text::"core"."entity_kind";--> statement-breakpoint
ALTER TABLE "core"."entity_organization" ALTER COLUMN "kind" TYPE "core"."entity_kind" USING "kind"::text::"core"."entity_kind";--> statement-breakpoint
DROP TYPE "core"."entity_kind_old";--> statement-breakpoint
ALTER TABLE "core"."entity_person" ALTER COLUMN "kind" SET DEFAULT 'person';--> statement-breakpoint
ALTER TABLE "core"."entity_group" ALTER COLUMN "kind" SET DEFAULT 'group';--> statement-breakpoint
ALTER TABLE "core"."entity_organization" ALTER COLUMN "kind" SET DEFAULT 'organization';--> statement-breakpoint
ALTER TABLE "core"."entity_person" ADD CONSTRAINT "entity_person_kind_check" CHECK ("kind" = 'person');--> statement-breakpoint
ALTER TABLE "core"."entity_group" ADD CONSTRAINT "entity_group_kind_check" CHECK ("kind" = 'group');--> statement-breakpoint
ALTER TABLE "core"."entity_organization" ADD CONSTRAINT "entity_organization_kind_check" CHECK ("kind" = 'organization');--> statement-breakpoint
ALTER TABLE "core"."entity_person" ADD CONSTRAINT "entity_person_entity_fkey" FOREIGN KEY ("id","kind") REFERENCES "core"."entity"("id","kind") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."entity_group" ADD CONSTRAINT "entity_group_entity_fkey" FOREIGN KEY ("id","kind") REFERENCES "core"."entity"("id","kind") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."entity_organization" ADD CONSTRAINT "entity_organization_entity_fkey" FOREIGN KEY ("id","kind") REFERENCES "core"."entity"("id","kind") ON DELETE CASCADE;--> statement-breakpoint
ALTER TYPE "core"."node_type" ADD VALUE 'album';--> statement-breakpoint
CREATE TABLE "core"."entity_work" (
	"id" uuid PRIMARY KEY,
	"kind" "core"."entity_kind" DEFAULT 'work'::"core"."entity_kind" NOT NULL,
	"medium" "core"."entity_work_medium",
	CONSTRAINT "entity_work_kind_check" CHECK ("kind" = 'work')
);
--> statement-breakpoint
CREATE TABLE "music"."album" (
	"id" uuid PRIMARY KEY,
	"title" text NOT NULL,
	"release_date" text,
	"duration" integer NOT NULL,
	"genre_id" uuid NOT NULL,
	"compilation" boolean DEFAULT false NOT NULL,
	CONSTRAINT "album_release_date_check" CHECK ("release_date" ~ '^[0-9]{4}(-[0-9]{2}-[0-9]{2})?$')
);
--> statement-breakpoint
CREATE TABLE "music"."album_artist" (
	"album_id" uuid,
	"entity_id" uuid,
	"credited_as" text,
	"order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "album_artist_pkey" PRIMARY KEY("album_id","entity_id")
);
--> statement-breakpoint
CREATE TABLE "music"."genre" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" text NOT NULL UNIQUE,
	"parent_id" uuid,
	CONSTRAINT "genre_not_self_check" CHECK ("parent_id" <> "id")
);
--> statement-breakpoint
CREATE TABLE "music"."listening" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"album_id" uuid NOT NULL,
	"date" date NOT NULL,
	"duration" integer,
	"context_tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "album_genre_id_index" ON "music"."album" ("genre_id");--> statement-breakpoint
CREATE INDEX "album_artist_entity_id_index" ON "music"."album_artist" ("entity_id");--> statement-breakpoint
CREATE INDEX "genre_parent_id_index" ON "music"."genre" ("parent_id");--> statement-breakpoint
CREATE INDEX "listening_album_id_index" ON "music"."listening" ("album_id");--> statement-breakpoint
CREATE INDEX "listening_date_index" ON "music"."listening" ("date");--> statement-breakpoint
ALTER TABLE "core"."entity_work" ADD CONSTRAINT "entity_work_entity_fkey" FOREIGN KEY ("id","kind") REFERENCES "core"."entity"("id","kind") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "music"."album" ADD CONSTRAINT "album_id_node_id_fkey" FOREIGN KEY ("id") REFERENCES "core"."node"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "music"."album" ADD CONSTRAINT "album_genre_id_genre_id_fkey" FOREIGN KEY ("genre_id") REFERENCES "music"."genre"("id");--> statement-breakpoint
ALTER TABLE "music"."album_artist" ADD CONSTRAINT "album_artist_album_id_album_id_fkey" FOREIGN KEY ("album_id") REFERENCES "music"."album"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "music"."album_artist" ADD CONSTRAINT "album_artist_entity_id_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "core"."entity"("id");--> statement-breakpoint
ALTER TABLE "music"."genre" ADD CONSTRAINT "genre_parent_id_genre_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "music"."genre"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "music"."listening" ADD CONSTRAINT "listening_album_id_album_id_fkey" FOREIGN KEY ("album_id") REFERENCES "music"."album"("id") ON DELETE CASCADE;