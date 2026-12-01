import { createFileRoute } from "@tanstack/react-router";

import { ModalError, ModalPending } from "../../../components/modal/ModalStatus";
import { seriesDetailsQuery } from "../../../modules/reading-book/api";
import DeleteSeriesModalForm from "../../../modules/reading-book/modals/DeleteSeriesModalForm";
import { withReturnToSchema } from "../../../router/search-params";

export const Route = createFileRoute("/reading-book/series/$seriesId/delete")({
	staticData: { modal: true },
	loader: ({ context, params }) =>
		context.queryClient.query({ ...seriesDetailsQuery(params.seriesId), staleTime: "static" }),
	pendingComponent: ModalPending,
	errorComponent: ModalError,
	validateSearch: withReturnToSchema,
	component: RouteComponent,
});

function RouteComponent() {
	const { seriesId } = Route.useParams();
	const { returnTo } = Route.useSearch();
	return <DeleteSeriesModalForm seriesId={seriesId} returnTo={returnTo} />;
}
