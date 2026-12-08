import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/comic/")({
	beforeLoad: () => {
		throw redirect({ to: "/comic/history" });
	},
});
