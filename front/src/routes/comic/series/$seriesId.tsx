import { createFileRoute } from "@tanstack/react-router";

import { seriesDetailsQuery } from "../../../modules/comic/api";
import SeriesDetails from "../../../modules/comic/pages/SeriesDetails";

export const Route = createFileRoute("/comic/series/$seriesId")({
	loader: ({ context, params }) =>
		context.queryClient.query({ ...seriesDetailsQuery(params.seriesId), staleTime: "static" }),
	component: RouteComponent,
});

function RouteComponent() {
	const { seriesId } = Route.useParams();
	return <SeriesDetails seriesId={seriesId} />;
}
