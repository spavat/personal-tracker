import { createFileRoute } from "@tanstack/react-router";

import AddListeningModalForm from "../../../../modules/music/modals/AddListeningModalForm";
import { withReturnToSchema } from "../../../../router/search-params";

export const Route = createFileRoute("/music/album/$albumId/_details/add")({
	staticData: { modal: true },
	validateSearch: withReturnToSchema,
	component: RouteComponent,
});

function RouteComponent() {
	const { albumId } = Route.useParams();
	const { returnTo } = Route.useSearch();
	return <AddListeningModalForm returnTo={returnTo} albumId={albumId} />;
}
