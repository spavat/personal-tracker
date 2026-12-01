import { createFileRoute } from "@tanstack/react-router";

import { ModalError, ModalPending } from "../../../components/modal/ModalStatus";
import { programDetailsQuery, programsQuery } from "../../../modules/broadcast/api";
import AddEpisodeModalForm from "../../../modules/broadcast/modals/AddEpisodeModalForm";
import { withReturnToSchema } from "../../../router/search-params";

export const Route = createFileRoute("/broadcast/$programId/_details/add")({
	staticData: { modal: true },
	loader: ({ context, params }) =>
		Promise.all([
			context.queryClient.query({ ...programsQuery(), staleTime: "static" }),
			context.queryClient.query({ ...programDetailsQuery(params.programId), staleTime: "static" }),
		]),
	pendingComponent: ModalPending,
	errorComponent: ModalError,
	validateSearch: withReturnToSchema,
	component: RouteComponent,
});

function RouteComponent() {
	const { programId } = Route.useParams();
	const { returnTo } = Route.useSearch();
	return <AddEpisodeModalForm programId={programId} returnTo={returnTo} />;
}
