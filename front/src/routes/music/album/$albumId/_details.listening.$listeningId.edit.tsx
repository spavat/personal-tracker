import { createFileRoute } from "@tanstack/react-router";

import { nodeLinksQuery } from "../../../../components/links/link-api";
import { ModalError, ModalPending } from "../../../../components/modal/ModalStatus";
import { listeningDetailsQuery } from "../../../../modules/music/api";
import EditListeningModalForm from "../../../../modules/music/modals/EditListeningModalForm";
import { withReturnToSchema } from "../../../../router/search-params";

export const Route = createFileRoute("/music/album/$albumId/_details/listening/$listeningId/edit")({
	staticData: { modal: true },
	// the listening, then its album's links (edited with it)
	loader: async ({ context, params }) => {
		const listening = await context.queryClient.query({
			...listeningDetailsQuery(params.listeningId),
			staleTime: "static",
		});
		await context.queryClient.query(nodeLinksQuery(listening.album.id));
	},
	pendingComponent: ModalPending,
	errorComponent: ModalError,
	validateSearch: withReturnToSchema,
	component: RouteComponent,
});

function RouteComponent() {
	const { listeningId } = Route.useParams();
	const { returnTo } = Route.useSearch();
	return <EditListeningModalForm listeningId={listeningId} returnTo={returnTo} />;
}
