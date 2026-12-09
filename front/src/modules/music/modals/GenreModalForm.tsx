import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { SubmitHandler, useForm } from "react-hook-form";

import Modal from "../../../components/modal/Modal";
import MutationError from "../../../components/status/MutationError";
import { useOptionalSuspenseQuery } from "../../../hooks/use-optional-suspense-query";
import { genresQuery, saveGenre } from "../api";

type GenreFormInputs = {
	name: string;
	// "" = no parent
	parentId: string;
};

const defaultValues: GenreFormInputs = { name: "", parentId: "" };

// A genre and its parent genre (its group in the stats): two levels, a parent has no parent
export default function GenreModalForm({ id, returnTo }: { id?: string; returnTo: string }) {
	const isEdit = Boolean(id);
	const navigate = useNavigate();
	const queryClient = useQueryClient();

	const loadedGenres = useOptionalSuspenseQuery(isEdit ? genresQuery() : undefined);
	const { data: genres = loadedGenres ?? [] } = useQuery(genresQuery());
	const genre = genres.find((g) => g.id === id);
	// a genre with children stays a parent
	const hasChildren = genres.some(({ parentId }) => parentId === id);
	const parents = genres.filter((g) => !g.parentId && g.id !== id);

	const {
		register,
		handleSubmit,
		reset,
		formState: { errors },
	} = useForm<GenreFormInputs>({
		// data is loaded before the modal opens: applied once, never overwritten by a background refetch
		defaultValues: genre ? { name: genre.name, parentId: genre.parentId ?? "" } : defaultValues,
	});

	const saveMutation = useMutation({
		mutationFn: saveGenre,
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["music"] });
			closeModal();
		},
	});

	function closeModal() {
		reset(defaultValues);
		navigate({ to: returnTo, replace: true, resetScroll: false });
	}

	const onSubmit: SubmitHandler<GenreFormInputs> = ({ name, parentId }) =>
		saveMutation.mutate({ id, name, parentId: parentId || null });

	return (
		<form onSubmit={handleSubmit(onSubmit)}>
			<Modal className="modal form dialog-medium" isOpen={true} onClose={closeModal} hasCloseBtn={true}>
				<div className="dialog-header">
					<h2 id="dialog-title">{isEdit ? "Modifier le genre" : "Ajouter un genre"}</h2>
				</div>

				<div className="dialog-body">
					<div className="form-grid">
						<label className="form-field full-width">
							<span>Nom</span>
							<input type="text" autoComplete="off" {...register("name", { required: true })} />
							{errors.name && <span className="error">Le nom est obligatoire</span>}
						</label>

						<label className="form-field full-width">
							<span>Genre parent</span>
							<select {...register("parentId")} disabled={hasChildren}>
								<option value="">Aucun</option>
								{parents.map((parent) => (
									<option key={parent.id} value={parent.id}>
										{parent.name}
									</option>
								))}
							</select>
							{hasChildren && (
								<span className="smalltext">
									Ce genre a des sous-genres : il reste un genre parent.
								</span>
							)}
						</label>
					</div>
				</div>

				<div className="dialog-footer">
					<MutationError error={saveMutation.error} />
					<button type="button" onClick={closeModal}>
						Annuler
					</button>
					<button type="submit" className="main" disabled={saveMutation.isPending}>
						{saveMutation.isPending ? "Enregistrement…" : "Enregistrer"}
					</button>
				</div>
			</Modal>
		</form>
	);
}
