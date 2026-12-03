import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/reports/data/")({
	beforeLoad: () => {
		const currentYear = String(Temporal.Now.plainDateISO().year);
		throw redirect({ to: "/reports/data/$year", params: { year: currentYear } });
	},
});
