import { createFileRoute } from "@tanstack/react-router";

import { ModalError, ModalPending } from "../../../components/modal/ModalStatus";
import { bookDetailsQuery } from "../../../modules/book/api";
import DeleteReadingModalForm from "../../../modules/book/modals/DeleteReadingModalForm";
import { withReturnToSchema } from "../../../router/search-params";

export const Route = createFileRoute("/book/book/$bookId/reading/$readingId/delete")({
	staticData: { modal: true },
	loader: async ({ context, params }) => {
		const book = await context.queryClient.query({ ...bookDetailsQuery(params.bookId), staleTime: "static" });
		if (!book.editions.some((edition) => edition.readings.some((reading) => reading.id === params.readingId))) {
			throw new Error("Lecture introuvable");
		}
	},
	pendingComponent: ModalPending,
	errorComponent: ModalError,
	validateSearch: withReturnToSchema,
	component: RouteComponent,
});

function RouteComponent() {
	const { bookId, readingId } = Route.useParams();
	const { returnTo } = Route.useSearch();
	return <DeleteReadingModalForm bookId={bookId} readingId={readingId} returnTo={returnTo} />;
}
