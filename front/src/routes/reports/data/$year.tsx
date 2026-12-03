import { createFileRoute } from "@tanstack/react-router";

import Data from "../../../modules/reports/pages/Data";

export const Route = createFileRoute("/reports/data/$year")({
	component: RouteComponent,
});

function RouteComponent() {
	const { year } = Route.useParams();
	return <Data year={year} />;
}
