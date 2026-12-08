import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/comic/history/")({
	beforeLoad: () => {
		const currentYear = String(Temporal.Now.plainDateISO().year);
		throw redirect({ to: "/comic/history/$year", params: { year: currentYear } });
	},
});
