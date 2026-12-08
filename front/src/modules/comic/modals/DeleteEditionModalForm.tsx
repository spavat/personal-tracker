import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import ConfirmDeleteModal from "../../../components/modal/ConfirmDeleteModal";
import { deleteEdition, workDetailsQuery } from "../api";
import { editionLabel } from "../utils";

export default function DeleteEditionModalForm({
	workId,
	editionId,
	returnTo,
}: {
	workId: string;
	editionId: string;
	returnTo: string;
}) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const { data: work } = useSuspenseQuery(workDetailsQuery(workId));
	const edition = work.editions.find(({ id }) => id === editionId)!;

	const deleteMutation = useMutation({
		mutationFn: deleteEdition,
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["comic"] });
			closeModal();
		},
	});

	function closeModal() {
		navigate({ to: returnTo, replace: true, resetScroll: false });
	}

	// the server refuses it: said before trying
	const hasReadings = edition.readings.length > 0;

	return (
		<ConfirmDeleteModal
			title="Supprimer l'édition"
			onClose={closeModal}
			onConfirm={() => deleteMutation.mutate({ id: workId, editionId })}
			mutation={deleteMutation}
			canDelete={!hasReadings}
		>
			<p>
				{hasReadings ? (
					"Cette édition a des lectures : supprimez-les d'abord."
				) : (
					<>
						Êtes-vous sûr de vouloir supprimer l'édition <strong>{editionLabel(edition)}</strong> ?
					</>
				)}
			</p>
		</ConfirmDeleteModal>
	);
}
