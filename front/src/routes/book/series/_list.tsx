import { createFileRoute } from "@tanstack/react-router";

import { seriesListQuery } from "../../../modules/book/api";
import SeriesList from "../../../modules/book/pages/SeriesList";

export const Route = createFileRoute("/book/series/_list")({
	loader: ({ context }) => context.queryClient.query({ ...seriesListQuery(), staleTime: "static" }),
	component: SeriesList,
});
