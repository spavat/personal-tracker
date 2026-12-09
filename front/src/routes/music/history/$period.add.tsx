import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";

import AddListeningModalForm from "../../../modules/music/modals/AddListeningModalForm";
import { withReturnToSchema } from "../../../router/search-params";

export const Route = createFileRoute("/music/history/$period/add")({
	staticData: { modal: true },
	validateSearch: withReturnToSchema.extend({
		// listen again to an album (from the search)
		albumId: z.uuid().optional(),
	}),
	component: RouteComponent,
});

function RouteComponent() {
	const { returnTo, albumId } = Route.useSearch();
	return <AddListeningModalForm returnTo={returnTo} albumId={albumId} />;
}
