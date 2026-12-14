import { createFileRoute } from "@tanstack/react-router";

import { ModalError, ModalPending } from "../../../components/modal/ModalStatus";
import { entityDetailsQuery } from "../../../modules/entities/api";
import DeleteEntityModalForm from "../../../modules/entities/modals/DeleteEntityModalForm";
import { withReturnToSchema } from "../../../router/search-params";

export const Route = createFileRoute("/entities/$entityId/_details/delete")({
	staticData: { modal: true },
	loader: ({ context, params }) =>
		context.queryClient.query({ ...entityDetailsQuery(params.entityId), staleTime: "static" }),
	pendingComponent: ModalPending,
	errorComponent: ModalError,
	validateSearch: withReturnToSchema,
	component: RouteComponent,
});

function RouteComponent() {
	const { entityId } = Route.useParams();
	const { returnTo } = Route.useSearch();
	return <DeleteEntityModalForm entityId={entityId} returnTo={returnTo} />;
}
