import { createFileRoute } from "@tanstack/react-router";

import { ModalError, ModalPending } from "../../../components/modal/ModalStatus";
import { bookDetailsQuery } from "../../../modules/reading-book/api";
import BookForm from "../../../modules/reading-book/forms/BookForm";
import { withReturnToSchema } from "../../../router/search-params";

export const Route = createFileRoute("/reading-book/list/_list/$bookId/edit")({
	staticData: { modal: true },
	loader: ({ context, params }) =>
		context.queryClient.query({ ...bookDetailsQuery(params.bookId), staleTime: "static" }),
	pendingComponent: ModalPending,
	errorComponent: ModalError,
	validateSearch: withReturnToSchema,
	component: RouteComponent,
});

function RouteComponent() {
	const { bookId } = Route.useParams();
	const { returnTo } = Route.useSearch();
	return <BookForm bookId={bookId} returnTo={returnTo} />;
}
