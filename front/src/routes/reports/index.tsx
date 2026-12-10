import { createFileRoute, redirect } from "@tanstack/react-router";

import { sessionQuery } from "../../auth/auth-client";

// a visitor only has the wrapped
export const Route = createFileRoute("/reports/")({
	beforeLoad: async ({ context }) => {
		const session = await context.queryClient.query(sessionQuery());
		throw redirect({ to: session ? "/reports/data" : "/reports/wrapped" });
	},
});
