-- An `unknown` entity kind: not known to be a person or a group yet (most music artists). See ticket 02 of
-- .scratch/music-postgres. Hand-written around the generated statements.

-- The migrator runs the pending migrations in one transaction, where a value added by ALTER TYPE … ADD VALUE
-- can't be used yet (entity_unknown's default and CHECK below): the type is recreated with it instead. The subtype FKs
-- on (id, kind), the subtype defaults and kind CHECKs depend on the type: dropped around the change, then restored.
ALTER TABLE "core"."entity_person" DROP CONSTRAINT "entity_person_entity_fkey";
--> statement-breakpoint
ALTER TABLE "core"."entity_group" DROP CONSTRAINT "entity_group_entity_fkey";
--> statement-breakpoint
ALTER TABLE "core"."entity_organization" DROP CONSTRAINT "entity_organization_entity_fkey";
--> statement-breakpoint
ALTER TABLE "core"."entity_work" DROP CONSTRAINT "entity_work_entity_fkey";
--> statement-breakpoint
ALTER TABLE "core"."entity_person" DROP CONSTRAINT "entity_person_kind_check";
--> statement-breakpoint
ALTER TABLE "core"."entity_group" DROP CONSTRAINT "entity_group_kind_check";
--> statement-breakpoint
ALTER TABLE "core"."entity_organization" DROP CONSTRAINT "entity_organization_kind_check";
--> statement-breakpoint
ALTER TABLE "core"."entity_work" DROP CONSTRAINT "entity_work_kind_check";
--> statement-breakpoint
ALTER TABLE "core"."entity_person" ALTER COLUMN "kind" DROP DEFAULT;
--> statement-breakpoint
ALTER TABLE "core"."entity_group" ALTER COLUMN "kind" DROP DEFAULT;
--> statement-breakpoint
ALTER TABLE "core"."entity_organization" ALTER COLUMN "kind" DROP DEFAULT;
--> statement-breakpoint
ALTER TABLE "core"."entity_work" ALTER COLUMN "kind" DROP DEFAULT;
--> statement-breakpoint
ALTER TYPE "core"."entity_kind" RENAME TO "entity_kind_old";
--> statement-breakpoint
CREATE TYPE "core"."entity_kind" AS ENUM('person', 'group', 'organization', 'work', 'unknown');
--> statement-breakpoint
ALTER TABLE "core"."entity" ALTER COLUMN "kind" TYPE "core"."entity_kind" USING "kind"::text::"core"."entity_kind";
--> statement-breakpoint
ALTER TABLE "core"."entity_person" ALTER COLUMN "kind" TYPE "core"."entity_kind" USING "kind"::text::"core"."entity_kind";
--> statement-breakpoint
ALTER TABLE "core"."entity_group" ALTER COLUMN "kind" TYPE "core"."entity_kind" USING "kind"::text::"core"."entity_kind";
--> statement-breakpoint
ALTER TABLE "core"."entity_organization" ALTER COLUMN "kind" TYPE "core"."entity_kind" USING "kind"::text::"core"."entity_kind";
--> statement-breakpoint
ALTER TABLE "core"."entity_work" ALTER COLUMN "kind" TYPE "core"."entity_kind" USING "kind"::text::"core"."entity_kind";
--> statement-breakpoint
DROP TYPE "core"."entity_kind_old";
--> statement-breakpoint
ALTER TABLE "core"."entity_person" ALTER COLUMN "kind" SET DEFAULT 'person';
--> statement-breakpoint
ALTER TABLE "core"."entity_group" ALTER COLUMN "kind" SET DEFAULT 'group';
--> statement-breakpoint
ALTER TABLE "core"."entity_organization" ALTER COLUMN "kind" SET DEFAULT 'organization';
--> statement-breakpoint
ALTER TABLE "core"."entity_work" ALTER COLUMN "kind" SET DEFAULT 'work';
--> statement-breakpoint
ALTER TABLE "core"."entity_person" ADD CONSTRAINT "entity_person_kind_check" CHECK ("kind" = 'person');
--> statement-breakpoint
ALTER TABLE "core"."entity_group" ADD CONSTRAINT "entity_group_kind_check" CHECK ("kind" = 'group');
--> statement-breakpoint
ALTER TABLE "core"."entity_organization" ADD CONSTRAINT "entity_organization_kind_check" CHECK ("kind" = 'organization');
--> statement-breakpoint
ALTER TABLE "core"."entity_work" ADD CONSTRAINT "entity_work_kind_check" CHECK ("kind" = 'work');
--> statement-breakpoint
ALTER TABLE "core"."entity_person" ADD CONSTRAINT "entity_person_entity_fkey" FOREIGN KEY ("id","kind") REFERENCES "core"."entity"("id","kind") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "core"."entity_group" ADD CONSTRAINT "entity_group_entity_fkey" FOREIGN KEY ("id","kind") REFERENCES "core"."entity"("id","kind") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "core"."entity_organization" ADD CONSTRAINT "entity_organization_entity_fkey" FOREIGN KEY ("id","kind") REFERENCES "core"."entity"("id","kind") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "core"."entity_work" ADD CONSTRAINT "entity_work_entity_fkey" FOREIGN KEY ("id","kind") REFERENCES "core"."entity"("id","kind") ON DELETE CASCADE;
--> statement-breakpoint
CREATE TABLE "core"."entity_unknown" (
	"id" uuid PRIMARY KEY,
	"kind" "core"."entity_kind" DEFAULT 'unknown'::"core"."entity_kind" NOT NULL,
	CONSTRAINT "entity_unknown_kind_check" CHECK ("kind" = 'unknown')
);
--> statement-breakpoint
ALTER TABLE "core"."entity_unknown" ADD CONSTRAINT "entity_unknown_entity_fkey" FOREIGN KEY ("id","kind") REFERENCES "core"."entity"("id","kind") ON DELETE CASCADE;
--> statement-breakpoint
-- The persons created by the music migration (decided 2026-12-09: `person` was only a default) become `unknown`: the
-- persons credited on an album and nowhere else, with no birth or death date, no link and no external id
CREATE TEMPORARY TABLE "music_only_person" AS
SELECT e."id" FROM "core"."entity" e
JOIN "core"."entity_person" p ON p."id" = e."id"
WHERE p."birth_date" IS NULL AND p."death_date" IS NULL
	AND EXISTS (SELECT 1 FROM "music"."album_artist" x WHERE x."entity_id" = e."id")
	AND NOT EXISTS (SELECT 1 FROM "show"."model_role" x WHERE x."entity_id" = e."id")
	AND NOT EXISTS (SELECT 1 FROM "show"."role" x WHERE x."entity_id" = e."id")
	AND NOT EXISTS (SELECT 1 FROM "show"."spectacle_creative" x WHERE x."entity_id" = e."id")
	AND NOT EXISTS (SELECT 1 FROM "book"."book_contributor" x WHERE x."entity_id" = e."id")
	AND NOT EXISTS (SELECT 1 FROM "book"."edition" x WHERE x."publisher_id" = e."id")
	AND NOT EXISTS (SELECT 1 FROM "book"."edition_contributor" x WHERE x."entity_id" = e."id")
	AND NOT EXISTS (SELECT 1 FROM "broadcast"."program_contributor" x WHERE x."entity_id" = e."id")
	AND NOT EXISTS (SELECT 1 FROM "broadcast"."episode_contributor" x WHERE x."entity_id" = e."id")
	AND NOT EXISTS (SELECT 1 FROM "comic"."work" x WHERE x."publisher_id" = e."id")
	AND NOT EXISTS (SELECT 1 FROM "comic"."work_contributor" x WHERE x."entity_id" = e."id")
	AND NOT EXISTS (SELECT 1 FROM "comic"."edition" x WHERE x."publisher_id" = e."id")
	AND NOT EXISTS (SELECT 1 FROM "comic"."edition_contributor" x WHERE x."entity_id" = e."id")
	AND NOT EXISTS (SELECT 1 FROM "core"."link" x WHERE e."id" IN (x."from_node_id", x."to_node_id"))
	AND NOT EXISTS (SELECT 1 FROM "core"."external_id" x WHERE x."node_id" = e."id");
--> statement-breakpoint
DELETE FROM "core"."entity_person" WHERE "id" IN (SELECT "id" FROM "music_only_person");
--> statement-breakpoint
UPDATE "core"."entity" SET "kind" = 'unknown' WHERE "id" IN (SELECT "id" FROM "music_only_person");
--> statement-breakpoint
INSERT INTO "core"."entity_unknown" ("id") SELECT "id" FROM "music_only_person";
--> statement-breakpoint
DROP TABLE "music_only_person";
