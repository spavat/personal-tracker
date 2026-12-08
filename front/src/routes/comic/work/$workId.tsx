import { createFileRoute } from "@tanstack/react-router";

import { workDetailsQuery } from "../../../modules/comic/api";
import WorkDetails from "../../../modules/comic/pages/WorkDetails";

export const Route = createFileRoute("/comic/work/$workId")({
	loader: ({ context, params }) =>
		context.queryClient.query({ ...workDetailsQuery(params.workId), staleTime: "static" }),
	component: RouteComponent,
});

function RouteComponent() {
	const { workId } = Route.useParams();
	return <WorkDetails workId={workId} />;
}
