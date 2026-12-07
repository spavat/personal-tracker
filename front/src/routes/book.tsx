import { createFileRoute } from "@tanstack/react-router";

import AppBook from "../modules/book";

export const Route = createFileRoute("/book")({
	component: AppBook,
});
