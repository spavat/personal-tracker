import { createFileRoute } from "@tanstack/react-router";

import { ModalError, ModalPending } from "../../../components/modal/ModalStatus";
import { workDetailsQuery } from "../../../modules/comic/api";
import ReadingForm from "../../../modules/comic/forms/ReadingForm";
import { withReturnToSchema } from "../../../router/search-params";

export const Route = createFileRoute("/comic/work/$workId/reading/add")({
	staticData: { modal: true },
	loader: ({ context, params }) =>
		context.queryClient.query({ ...workDetailsQuery(params.workId), staleTime: "static" }),
	pendingComponent: ModalPending,
	errorComponent: ModalError,
	validateSearch: withReturnToSchema,
	component: RouteComponent,
});

function RouteComponent() {
	const { workId } = Route.useParams();
	const { returnTo } = Route.useSearch();
	return <ReadingForm workId={workId} returnTo={returnTo} />;
}
