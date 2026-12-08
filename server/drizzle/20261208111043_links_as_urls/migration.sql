-- the links {name|label, url} become their URLs only: named after their site on display (no subquery in USING: a
-- temporary function reads them)
CREATE FUNCTION pg_temp.link_urls(links jsonb) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$
	SELECT coalesce(array_agg(link->>'url' ORDER BY position), '{}'::text[])
	FROM jsonb_array_elements(links) WITH ORDINALITY AS l(link, position)
	WHERE coalesce(link->>'url', '') <> ''
$$;--> statement-breakpoint
ALTER TABLE "comic"."work" ALTER COLUMN "links" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "comic"."work" ALTER COLUMN "links" SET DATA TYPE text[] USING pg_temp.link_urls("links");--> statement-breakpoint
ALTER TABLE "comic"."work" ALTER COLUMN "links" SET DEFAULT '{}'::text[];--> statement-breakpoint
ALTER TABLE "show"."spectacle" ALTER COLUMN "links" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "show"."spectacle" ALTER COLUMN "links" SET DATA TYPE text[] USING pg_temp.link_urls("links");--> statement-breakpoint
ALTER TABLE "show"."spectacle" ALTER COLUMN "links" SET DEFAULT '{}'::text[];
