import { createFileRoute } from "@tanstack/react-router";

import { ModalError, ModalPending } from "../../../components/modal/ModalStatus";
import { albumQuery } from "../../../modules/music/api";
import AlbumDetailsModal from "../../../modules/music/modals/AlbumDetailsModal";
import { withReturnToSchema } from "../../../router/search-params";

export const Route = createFileRoute("/entities/$entityId/_details/album/$albumId")({
	staticData: { modal: true },
	loader: ({ context, params }) => context.queryClient.query({ ...albumQuery(params.albumId), staleTime: "static" }),
	pendingComponent: ModalPending,
	errorComponent: ModalError,
	validateSearch: withReturnToSchema,
	component: RouteComponent,
});

function RouteComponent() {
	const { albumId } = Route.useParams();
	const { returnTo } = Route.useSearch();
	return <AlbumDetailsModal albumId={albumId} returnTo={returnTo} />;
}
