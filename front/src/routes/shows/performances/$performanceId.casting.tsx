import { createFileRoute } from "@tanstack/react-router";

import { entitiesQuery } from "../../../components/entities/entity-api";
import { ModalError, ModalPending } from "../../../components/modal/ModalStatus";
import { performanceDetailsQuery } from "../../../modules/show/api";
import CastingModalForm from "../../../modules/show/modals/CastingModalForm";
import { withReturnToSchema } from "../../../router/search-params";

export const Route = createFileRoute("/shows/performances/$performanceId/casting")({
	staticData: { modal: true },
	loader: ({ context, params }) =>
		Promise.all([
			context.queryClient.query({ ...performanceDetailsQuery(params.performanceId), staleTime: "static" }),
			context.queryClient.query({ ...entitiesQuery("person"), staleTime: "static" }),
		]),
	pendingComponent: ModalPending,
	errorComponent: ModalError,
	validateSearch: withReturnToSchema,
	component: RouteComponent,
});

function RouteComponent() {
	const { performanceId } = Route.useParams();
	const { returnTo } = Route.useSearch();
	return <CastingModalForm performanceId={performanceId} returnTo={returnTo} />;
}
