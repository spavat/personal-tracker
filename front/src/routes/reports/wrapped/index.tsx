import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/reports/wrapped/")({
	beforeLoad: () => {
		const currentYear = String(Temporal.Now.plainDateISO().year);
		throw redirect({ to: "/reports/wrapped/$year", params: { year: currentYear } });
	},
});
