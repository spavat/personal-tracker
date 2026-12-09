import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import ConfirmDeleteModal from "../../../components/modal/ConfirmDeleteModal";
import { formatDate } from "../../../utils";
import { albumArtists } from "../album-label";
import { deleteItem, listeningDetailsQuery } from "../api";

export default function DeleteListeningModalForm({ listeningId, returnTo }: { listeningId: string; returnTo: string }) {
	const navigate = useNavigate();

	const queryClient = useQueryClient();

	const saveMutation = useMutation({
		mutationFn: deleteItem,
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["music"] });
			closeModal();
		},
	});

	const { data: listening } = useSuspenseQuery(listeningDetailsQuery(listeningId));

	function closeModal() {
		navigate({
			to: returnTo,
			replace: true,
			resetScroll: false,
		});
	}

	function deleteAndClose() {
		saveMutation.mutate({
			id: listeningId,
		});
	}

	return (
		<ConfirmDeleteModal
			title="Supprimer une écoute"
			onClose={closeModal}
			onConfirm={deleteAndClose}
			mutation={saveMutation}
		>
			<p>
				Êtes-vous sûr de vouloir supprimer l'écoute ?<br />
				{listening && (
					<>
						Date : {formatDate(listening.date)}
						<br />
						Artiste : <strong>{albumArtists(listening.album, ", ")}</strong> <br />
						Album : <strong>{listening.album.title}</strong>
					</>
				)}
			</p>
		</ConfirmDeleteModal>
	);
}
