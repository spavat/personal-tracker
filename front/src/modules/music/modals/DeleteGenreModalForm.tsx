import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import ConfirmDeleteModal from "../../../components/modal/ConfirmDeleteModal";
import { deleteGenre, genresQuery } from "../api";

export default function DeleteGenreModalForm({ id, returnTo }: { id: string; returnTo: string }) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();

	const { data: musicGenres } = useSuspenseQuery(genresQuery());
	const musicGenre = musicGenres.find((g) => g.id === id)!;
	const children = musicGenres.filter(({ parentId }) => parentId === id);

	const deleteMutation = useMutation({
		mutationFn: deleteGenre,
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["music"] });
			closeModal();
		},
	});

	function closeModal() {
		navigate({ to: returnTo, replace: true, resetScroll: false });
	}

	function confirmDelete() {
		deleteMutation.mutate({ id });
	}

	return (
		<ConfirmDeleteModal
			title="Supprimer le genre"
			onClose={closeModal}
			onConfirm={confirmDelete}
			mutation={deleteMutation}
		>
			<p>
				Êtes-vous sûr de vouloir supprimer le genre <strong>{musicGenre.name}</strong> ?
			</p>
			{children.length > 0 && (
				<p>Ses sous-genres ({children.map(({ name }) => name).join(", ")}) n'auront plus de genre parent.</p>
			)}
			{musicGenre.albumsCount > 0 && (
				<p>
					<i className="fa-solid fa-triangle-exclamation"></i> Il est utilisé par {musicGenre.albumsCount}{" "}
					album(s) : changez d'abord leur genre.
				</p>
			)}
		</ConfirmDeleteModal>
	);
}
