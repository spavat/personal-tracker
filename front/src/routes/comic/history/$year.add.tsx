import { createFileRoute } from "@tanstack/react-router";

import WorkForm from "../../../modules/comic/forms/WorkForm";
import { withReturnToSchema } from "../../../router/search-params";

export const Route = createFileRoute("/comic/history/$year/add")({
	staticData: { modal: true },
	validateSearch: withReturnToSchema,
	component: RouteComponent,
});

function RouteComponent() {
	const { returnTo } = Route.useSearch();
	return <WorkForm returnTo={returnTo} />;
}
