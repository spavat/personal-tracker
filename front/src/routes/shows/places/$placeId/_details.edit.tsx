import { createFileRoute } from "@tanstack/react-router";

import { ModalError, ModalPending } from "../../../../components/modal/ModalStatus";
import { placeDetailsQuery } from "../../../../modules/show/api";
import PlaceModalForm from "../../../../modules/show/modals/PlaceModalForm";
import { withReturnToSchema } from "../../../../router/search-params";

export const Route = createFileRoute("/shows/places/$placeId/_details/edit")({
	staticData: { modal: true },
	loader: ({ context, params }) =>
		context.queryClient.query({ ...placeDetailsQuery(params.placeId, false), staleTime: "static" }),
	pendingComponent: ModalPending,
	errorComponent: ModalError,
	validateSearch: withReturnToSchema,
	component: RouteComponent,
});

function RouteComponent() {
	const { placeId } = Route.useParams();
	const { returnTo } = Route.useSearch();
	return <PlaceModalForm placeId={placeId} returnTo={returnTo} />;
}
