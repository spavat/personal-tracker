CREATE TABLE "show"."spectacle_creative" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"spectacle_id" uuid NOT NULL,
	"entity_id" uuid NOT NULL,
	"category" varchar(20) NOT NULL,
	"label" varchar(100),
	"main" boolean DEFAULT true NOT NULL,
	"order" integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX "spectacle_creative_spectacle_id_index" ON "show"."spectacle_creative" ("spectacle_id");--> statement-breakpoint
CREATE INDEX "spectacle_creative_entity_id_index" ON "show"."spectacle_creative" ("entity_id");--> statement-breakpoint
ALTER TABLE "show"."spectacle_creative" ADD CONSTRAINT "spectacle_creative_spectacle_id_spectacle_id_fkey" FOREIGN KEY ("spectacle_id") REFERENCES "show"."spectacle"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "show"."spectacle_creative" ADD CONSTRAINT "spectacle_creative_entity_id_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "core"."entity"("id");