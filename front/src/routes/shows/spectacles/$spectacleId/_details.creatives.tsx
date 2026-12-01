import { createFileRoute } from "@tanstack/react-router";

import { entitiesQuery } from "../../../../components/entities/entity-api";
import { ModalError, ModalPending } from "../../../../components/modal/ModalStatus";
import { spectacleDetailsQuery } from "../../../../modules/show/api";
import CreativesModalForm from "../../../../modules/show/modals/CreativesModalForm";
import { withReturnToSchema } from "../../../../router/search-params";

export const Route = createFileRoute("/shows/spectacles/$spectacleId/_details/creatives")({
	staticData: { modal: true },
	loader: ({ context, params }) =>
		Promise.all([
			context.queryClient.query({ ...spectacleDetailsQuery(params.spectacleId), staleTime: "static" }),
			context.queryClient.query({ ...entitiesQuery("person"), staleTime: "static" }),
		]),
	pendingComponent: ModalPending,
	errorComponent: ModalError,
	validateSearch: withReturnToSchema,
	component: RouteComponent,
});

function RouteComponent() {
	const { spectacleId } = Route.useParams();
	const { returnTo } = Route.useSearch();
	return <CreativesModalForm spectacleId={spectacleId} returnTo={returnTo} />;
}
