import { createFileRoute } from "@tanstack/react-router";

import AppComic from "../modules/comic";

export const Route = createFileRoute("/comic")({
	component: AppComic,
});
