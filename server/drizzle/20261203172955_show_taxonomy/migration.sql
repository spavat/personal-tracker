CREATE TYPE "show"."spectacle_type" AS ENUM('musical', 'musical-show', 'theatre', 'concert', 'dance', 'cabaret', 'comedy', 'opera', 'circus', 'other');--> statement-breakpoint
ALTER TABLE "show"."spectacle" ADD COLUMN "type" "show"."spectacle_type";--> statement-breakpoint
ALTER TABLE "show"."spectacle" ADD COLUMN "tags" text[] DEFAULT '{}'::text[] NOT NULL;