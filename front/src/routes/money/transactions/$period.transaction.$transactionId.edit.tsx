import { createFileRoute } from "@tanstack/react-router";

import { ModalError, ModalPending } from "../../../components/modal/ModalStatus";
import { categoriesQuery, paymentTypesQuery, tagsQuery, transactionQuery } from "../../../modules/money/api";
import NewTransactionForm from "../../../modules/money/NewTransactionForm";
import { withReturnToSchema } from "../../../router/search-params";

export const Route = createFileRoute("/money/transactions/$period/transaction/$transactionId/edit")({
	staticData: { modal: true },
	loader: ({ context, params }) =>
		Promise.all([
			context.queryClient.query({ ...transactionQuery(parseInt(params.transactionId, 10)), staleTime: "static" }),
			context.queryClient.query({ ...categoriesQuery(), staleTime: "static" }),
			context.queryClient.query({ ...paymentTypesQuery(), staleTime: "static" }),
			context.queryClient.query({ ...tagsQuery(), staleTime: "static" }),
		]),
	pendingComponent: ModalPending,
	errorComponent: ModalError,
	validateSearch: withReturnToSchema,
	component: RouteComponent,
});

function RouteComponent() {
	const { returnTo } = Route.useSearch();
	const { transactionId } = Route.useParams();
	return <NewTransactionForm transactionId={parseInt(transactionId, 10)} returnTo={returnTo} />;
}
