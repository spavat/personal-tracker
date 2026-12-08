import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import ConfirmDeleteModal from "../../../components/modal/ConfirmDeleteModal";
import { formatDate } from "../../../utils";
import { deleteReading, workDetailsQuery } from "../api";
import { readingName } from "../utils";

export default function DeleteReadingModalForm({
	workId,
	readingId,
	returnTo,
}: {
	workId: string;
	readingId: string;
	returnTo: string;
}) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const { data: work } = useSuspenseQuery(workDetailsQuery(workId));
	const reading = work.editions.flatMap(({ readings }) => readings).find(({ id }) => id === readingId)!;

	const deleteMutation = useMutation({
		mutationFn: deleteReading,
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["comic"] });
			closeModal();
		},
	});

	function closeModal() {
		navigate({ to: returnTo, replace: true, resetScroll: false });
	}

	return (
		<ConfirmDeleteModal
			title="Supprimer lecture"
			onClose={closeModal}
			onConfirm={() => deleteMutation.mutate({ id: workId, readingId })}
			mutation={deleteMutation}
		>
			<p>
				Êtes-vous sûr de vouloir supprimer la lecture ?<br />
				Nom : <strong>{readingName(reading)}</strong>
				<br />
				Date : {formatDate(reading.date)}
			</p>
		</ConfirmDeleteModal>
	);
}
