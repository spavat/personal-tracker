import { createFileRoute } from "@tanstack/react-router";

import Wrapped from "../../../modules/reports/pages/Wrapped";

export const Route = createFileRoute("/reports/wrapped/$year")({
	component: RouteComponent,
});

function RouteComponent() {
	const { year } = Route.useParams();
	return <Wrapped year={year} />;
}
