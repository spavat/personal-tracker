import { createFileRoute } from "@tanstack/react-router";

import BookForm from "../../../modules/book/forms/BookForm";
import { withReturnToSchema } from "../../../router/search-params";

export const Route = createFileRoute("/book/history/$year/add")({
	staticData: { modal: true },
	validateSearch: withReturnToSchema,
	component: RouteComponent,
});

function RouteComponent() {
	const { returnTo } = Route.useSearch();
	return <BookForm returnTo={returnTo} />;
}
