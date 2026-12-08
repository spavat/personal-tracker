import { createFileRoute } from "@tanstack/react-router";

import { ModalError, ModalPending } from "../../../components/modal/ModalStatus";
import { workDetailsQuery } from "../../../modules/comic/api";
import DeleteEditionModalForm from "../../../modules/comic/modals/DeleteEditionModalForm";
import { withReturnToSchema } from "../../../router/search-params";

export const Route = createFileRoute("/comic/work/$workId/edition/$editionId/delete")({
	staticData: { modal: true },
	loader: async ({ context, params }) => {
		const work = await context.queryClient.query({ ...workDetailsQuery(params.workId), staleTime: "static" });
		if (!work.editions.some((edition) => edition.id === params.editionId)) {
			throw new Error("Édition introuvable");
		}
	},
	pendingComponent: ModalPending,
	errorComponent: ModalError,
	validateSearch: withReturnToSchema,
	component: RouteComponent,
});

function RouteComponent() {
	const { workId, editionId } = Route.useParams();
	const { returnTo } = Route.useSearch();
	return <DeleteEditionModalForm workId={workId} editionId={editionId} returnTo={returnTo} />;
}
