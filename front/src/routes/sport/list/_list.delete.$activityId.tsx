import { createFileRoute } from "@tanstack/react-router";

import { ModalError, ModalPending } from "../../../components/modal/ModalStatus";
import { activityDetailsQuery } from "../../../modules/sport/api";
import DeleteActivityModalForm from "../../../modules/sport/modals/DeleteActivityModalForm";
import { withReturnToSchema } from "../../../router/search-params";

export const Route = createFileRoute("/sport/list/_list/delete/$activityId")({
	staticData: { modal: true },
	loader: ({ context, params }) =>
		context.queryClient.query({ ...activityDetailsQuery(params.activityId), staleTime: "static" }),
	pendingComponent: ModalPending,
	errorComponent: ModalError,
	validateSearch: withReturnToSchema,
	component: RouteComponent,
});

function RouteComponent() {
	const { activityId } = Route.useParams();
	const { returnTo } = Route.useSearch();
	return <DeleteActivityModalForm activityId={activityId} returnTo={returnTo} />;
}
