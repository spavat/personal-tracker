import { createFileRoute } from "@tanstack/react-router";

import { storedSortQuery } from "../../../hooks/use-sort-table";
import { workListSort } from "../../../modules/comic/api";
import WorkList from "../../../modules/comic/pages/WorkList";

export const Route = createFileRoute("/comic/list/_list")({
	loader: ({ context }) => context.queryClient.query({ ...storedSortQuery(workListSort), staleTime: "static" }),
	component: WorkList,
});
