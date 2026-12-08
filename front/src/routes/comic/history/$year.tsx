import { createFileRoute } from "@tanstack/react-router";

import { yearQuery } from "../../../hooks/use-year-changer";
import { comicHistory } from "../../../modules/comic/api";
import History from "../../../modules/comic/pages/History";

export const Route = createFileRoute("/comic/history/$year")({
	loader: ({ context, params }) =>
		context.queryClient.query({ ...yearQuery(comicHistory, params.year), staleTime: "static" }),
	component: RouteComponent,
});
function RouteComponent() {
	const { year } = Route.useParams();
	return <History year={year} />;
}
