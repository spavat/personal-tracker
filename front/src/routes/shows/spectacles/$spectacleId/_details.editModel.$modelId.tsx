import { createFileRoute } from "@tanstack/react-router";

import { entitiesQuery } from "../../../../components/entities/entity-api";
import { ModalError, ModalPending } from "../../../../components/modal/ModalStatus";
import { modelDetailsQuery } from "../../../../modules/show/api";
import ModelModalForm from "../../../../modules/show/modals/ModelModalForm";
import { withReturnToSchema } from "../../../../router/search-params";

export const Route = createFileRoute("/shows/spectacles/$spectacleId/_details/editModel/$modelId")({
	staticData: { modal: true },
	loader: ({ context, params }) =>
		Promise.all([
			context.queryClient.query({ ...modelDetailsQuery(params.modelId), staleTime: "static" }),
			context.queryClient.query({ ...entitiesQuery("person"), staleTime: "static" }),
		]),
	pendingComponent: ModalPending,
	errorComponent: ModalError,
	validateSearch: withReturnToSchema,
	component: RouteComponent,
});

function RouteComponent() {
	const { modelId, spectacleId } = Route.useParams();
	const { returnTo } = Route.useSearch();
	return <ModelModalForm modelId={modelId} spectacleId={spectacleId} returnTo={returnTo} />;
}
