import { createFileRoute } from "@tanstack/react-router";

import { bookDetailsQuery } from "../../../modules/book/api";
import BookDetails from "../../../modules/book/pages/BookDetails";

export const Route = createFileRoute("/book/book/$bookId")({
	loader: ({ context, params }) =>
		context.queryClient.query({ ...bookDetailsQuery(params.bookId), staleTime: "static" }),
	component: RouteComponent,
});

function RouteComponent() {
	const { bookId } = Route.useParams();
	return <BookDetails bookId={bookId} />;
}
