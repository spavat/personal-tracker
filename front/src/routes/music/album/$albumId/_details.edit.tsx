import { createFileRoute } from "@tanstack/react-router";

import { nodeLinksQuery } from "../../../../components/links/link-api";
import { ModalError, ModalPending } from "../../../../components/modal/ModalStatus";
import { albumQuery } from "../../../../modules/music/api";
import EditAlbumModalForm from "../../../../modules/music/modals/EditAlbumModalForm";
import { withReturnToSchema } from "../../../../router/search-params";

export const Route = createFileRoute("/music/album/$albumId/_details/edit")({
	staticData: { modal: true },
	loader: ({ context, params }) =>
		Promise.all([
			context.queryClient.query({ ...albumQuery(params.albumId), staleTime: "static" }),
			context.queryClient.query(nodeLinksQuery(params.albumId)),
		]),
	pendingComponent: ModalPending,
	errorComponent: ModalError,
	validateSearch: withReturnToSchema,
	component: RouteComponent,
});

function RouteComponent() {
	const { albumId } = Route.useParams();
	const { returnTo } = Route.useSearch();
	return <EditAlbumModalForm albumId={albumId} returnTo={returnTo} />;
}
