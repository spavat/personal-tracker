import { createFileRoute } from "@tanstack/react-router";

import { storedSortQuery } from "../../../hooks/use-sort-table";
import { bookListSort } from "../../../modules/book/api";
import BookList from "../../../modules/book/pages/BookList";

export const Route = createFileRoute("/book/list/_list")({
	loader: ({ context }) => context.queryClient.query({ ...storedSortQuery(bookListSort), staleTime: "static" }),
	component: BookList,
});
