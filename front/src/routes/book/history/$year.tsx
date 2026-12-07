import { createFileRoute } from "@tanstack/react-router";

import { yearQuery } from "../../../hooks/use-year-changer";
import { bookHistory } from "../../../modules/book/api";
import History from "../../../modules/book/pages/History";

export const Route = createFileRoute("/book/history/$year")({
	loader: ({ context, params }) =>
		context.queryClient.query({ ...yearQuery(bookHistory, params.year), staleTime: "static" }),
	component: RouteComponent,
});

function RouteComponent() {
	const { year } = Route.useParams();
	return <History year={year} />;
}
