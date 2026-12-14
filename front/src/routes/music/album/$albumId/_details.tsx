import { createFileRoute } from "@tanstack/react-router";

import { albumQuery } from "../../../../modules/music/api";
import AlbumDetails from "../../../../modules/music/pages/AlbumDetails";

export const Route = createFileRoute("/music/album/$albumId/_details")({
	loader: ({ context, params }) => context.queryClient.query({ ...albumQuery(params.albumId), staleTime: "static" }),
	component: RouteComponent,
});

function RouteComponent() {
	const { albumId } = Route.useParams();
	return <AlbumDetails albumId={albumId} />;
}
