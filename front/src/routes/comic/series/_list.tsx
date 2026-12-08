import { createFileRoute } from "@tanstack/react-router";

import { seriesListQuery } from "../../../modules/comic/api";
import SeriesList from "../../../modules/comic/pages/SeriesList";

export const Route = createFileRoute("/comic/series/_list")({
	loader: ({ context }) => context.queryClient.query({ ...seriesListQuery(), staleTime: "static" }),
	component: SeriesList,
});
