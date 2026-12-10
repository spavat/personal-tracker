ALTER TABLE "game"."game" ADD COLUMN "genre" text;--> statement-breakpoint
ALTER TABLE "game"."game" ADD COLUMN "subgenres" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "game"."game" ADD CONSTRAINT "game_subgenres_need_genre_check" CHECK ("genre" is not null or cardinality("subgenres") = 0);