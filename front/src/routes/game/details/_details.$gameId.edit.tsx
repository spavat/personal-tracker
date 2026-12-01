import { createFileRoute } from "@tanstack/react-router";

import { ModalError, ModalPending } from "../../../components/modal/ModalStatus";
import { gameDetailsQuery } from "../../../modules/game/api";
import GameModalForm from "../../../modules/game/modals/GameModalForm";
import { withReturnToSchema } from "../../../router/search-params";

export const Route = createFileRoute("/game/details/_details/$gameId/edit")({
	staticData: { modal: true },
	loader: ({ context, params }) =>
		context.queryClient.query({ ...gameDetailsQuery(params.gameId), staleTime: "static" }),
	pendingComponent: ModalPending,
	errorComponent: ModalError,
	validateSearch: withReturnToSchema,
	component: RouteComponent,
});

function RouteComponent() {
	const { gameId } = Route.useParams();
	const { returnTo } = Route.useSearch();
	return <GameModalForm gameId={gameId} returnTo={returnTo} />;
}
