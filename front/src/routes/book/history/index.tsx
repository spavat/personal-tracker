import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/book/history/")({
	beforeLoad: () => {
		const currentYear = String(Temporal.Now.plainDateISO().year);
		throw redirect({ to: "/book/history/$year", params: { year: currentYear } });
	},
});
