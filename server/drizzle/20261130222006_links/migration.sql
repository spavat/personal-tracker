CREATE TABLE "core"."link" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"from_node_id" uuid NOT NULL,
	"to_node_id" uuid NOT NULL,
	"label" text NOT NULL,
	"detail" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "link_from_node_id_to_node_id_key" UNIQUE("from_node_id","to_node_id"),
	CONSTRAINT "link_not_self_check" CHECK ("from_node_id" <> "to_node_id")
);
--> statement-breakpoint
CREATE INDEX "link_to_node_id_index" ON "core"."link" ("to_node_id");--> statement-breakpoint
ALTER TABLE "core"."link" ADD CONSTRAINT "link_from_node_id_node_id_fkey" FOREIGN KEY ("from_node_id") REFERENCES "core"."node"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."link" ADD CONSTRAINT "link_to_node_id_node_id_fkey" FOREIGN KEY ("to_node_id") REFERENCES "core"."node"("id") ON DELETE CASCADE;