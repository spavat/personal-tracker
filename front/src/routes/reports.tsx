import { createFileRoute } from "@tanstack/react-router";

import AppReports from "../modules/reports";

export const Route = createFileRoute("/reports")({
	component: AppReports,
});
