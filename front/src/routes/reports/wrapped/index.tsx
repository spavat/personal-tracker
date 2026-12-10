import { createFileRoute, redirect } from "@tanstack/react-router";

import { wrappedYear } from "../../../modules/reports/wrapped/wrapped-year";

export const Route = createFileRoute("/reports/wrapped/")({
	beforeLoad: () => {
		throw redirect({ to: "/reports/wrapped/$year", params: { year: wrappedYear() } });
	},
});
