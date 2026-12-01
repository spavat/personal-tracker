import { createFileRoute } from "@tanstack/react-router";

import { ModalError, ModalPending } from "../../components/modal/ModalStatus";
import { contextTagsQuery } from "../../modules/context-tags/api";
import DeleteContextTagModalForm from "../../modules/context-tags/modals/DeleteContextTagModalForm";
import { withReturnToSchema } from "../../router/search-params";

export const Route = createFileRoute("/context-tags/_list/delete/$id")({
	staticData: { modal: true },
	loader: async ({ context, params }) => {
		const contextTags = await context.queryClient.query({ ...contextTagsQuery(), staleTime: "static" });
		if (!contextTags.some((contextTag) => contextTag.id === params.id)) {
			throw new Error("Tag principal introuvable");
		}
	},
	pendingComponent: ModalPending,
	errorComponent: ModalError,
	validateSearch: withReturnToSchema,
	component: RouteComponent,
});

function RouteComponent() {
	const { id } = Route.useParams();
	const { returnTo } = Route.useSearch();
	return <DeleteContextTagModalForm id={id} returnTo={returnTo} />;
}
