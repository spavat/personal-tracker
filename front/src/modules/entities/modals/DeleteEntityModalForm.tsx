import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import ConfirmDeleteModal from "../../../components/modal/ConfirmDeleteModal";
import { deleteEntity, entityDetailsQuery } from "../api";

export default function DeleteEntityModalForm({ entityId, returnTo }: { entityId: string; returnTo: string }) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const { data: entity } = useSuspenseQuery(entityDetailsQuery(entityId));

	const deleteMutation = useMutation({
		mutationFn: () => deleteEntity(entityId),
		onSuccess: () => {
			// the entity is gone: refetching it would only retry a 404
			queryClient.removeQueries({ queryKey: entityDetailsQuery(entityId).queryKey });
			queryClient.invalidateQueries({ queryKey: ["entities"] });
			navigate({ to: "/entities", replace: true });
		},
	});

	function closeModal() {
		navigate({ to: returnTo, replace: true, resetScroll: false });
	}

	return (
		<ConfirmDeleteModal
			title="Supprimer l'entité"
			onClose={closeModal}
			onConfirm={() => deleteMutation.mutate()}
			mutation={deleteMutation}
		>
			<p>
				Êtes-vous sûr de vouloir supprimer <strong>{entity.name}</strong> ?
			</p>
		</ConfirmDeleteModal>
	);
}
