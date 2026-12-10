import { createFileRoute, redirect } from "@tanstack/react-router";

import { sessionQuery } from "../../../auth/auth-client";
import Wrapped from "../../../modules/reports/pages/Wrapped";
import { wrappedYear } from "../../../modules/reports/wrapped/wrapped-year";

export const Route = createFileRoute("/reports/wrapped/$year")({
	// a visitor only sees the wrapped year
	beforeLoad: async ({ context, params }) => {
		const session = await context.queryClient.query(sessionQuery());
		if (!session && params.year !== wrappedYear()) {
			throw redirect({ to: "/reports/wrapped/$year", params: { year: wrappedYear() } });
		}
	},
	component: RouteComponent,
});

function RouteComponent() {
	const { year } = Route.useParams();
	return <Wrapped year={year} />;
}
