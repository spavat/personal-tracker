import { createFileRoute } from "@tanstack/react-router";

import { ModalError, ModalPending } from "../../../components/modal/ModalStatus";
import { workDetailsQuery } from "../../../modules/comic/api";
import ReadingForm from "../../../modules/comic/forms/ReadingForm";
import { withReturnToSchema } from "../../../router/search-params";

export const Route = createFileRoute("/comic/work/$workId/reading/$readingId/edit")({
	staticData: { modal: true },
	loader: async ({ context, params }) => {
		const work = await context.queryClient.query({ ...workDetailsQuery(params.workId), staleTime: "static" });
		if (!work.editions.some(({ readings }) => readings.some((reading) => reading.id === params.readingId))) {
			throw new Error("Lecture introuvable");
		}
	},
	pendingComponent: ModalPending,
	errorComponent: ModalError,
	validateSearch: withReturnToSchema,
	component: RouteComponent,
});

function RouteComponent() {
	const { workId, readingId } = Route.useParams();
	const { returnTo } = Route.useSearch();
	return <ReadingForm workId={workId} readingId={readingId} returnTo={returnTo} />;
}
