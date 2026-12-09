import { EntityCompletionListSchema } from "@personal-tracker/shared/entity";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import Complete from "../../../modules/entities/pages/Complete";

export const Route = createFileRoute("/entities/complete/")({
	// the list worked through, in the URL
	validateSearch: z.object({ list: EntityCompletionListSchema.catch("unknown") }),
	component: RouteComponent,
});

function RouteComponent() {
	const { list } = Route.useSearch();
	return <Complete list={list} />;
}
