import { ReadingUnitSchema } from "@personal-tracker/shared/comic";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useFieldArray, useForm } from "react-hook-form";

import Badge from "../../../components/display/Badge";
import BadgeEdit from "../../../components/form/BadgeEdit";
import Modal from "../../../components/modal/Modal";
import MutationError from "../../../components/status/MutationError";
import { saveReading, workDetailsQuery } from "../api";
import { editionLabel, UNIT_LABELS } from "../utils";
import { type ReadingFormData, toReadingFormData, toSaveReading } from "./ReadingForm.utils";

export default function ReadingForm({
	workId,
	readingId,
	returnTo,
}: {
	workId: string;
	readingId?: string;
	returnTo: string;
}) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const { data: work } = useSuspenseQuery(workDetailsQuery(workId));
	const reading = work.editions.flatMap(({ readings }) => readings).find(({ id }) => id === readingId);

	const {
		control,
		register,
		handleSubmit,
		formState: { errors },
	} = useForm<ReadingFormData>({
		// data is loaded before the modal opens: applied once, never overwritten by a background refetch
		defaultValues: toReadingFormData(work, reading),
	});
	const tags = useFieldArray({ control, name: "tags" });

	const saveMutation = useMutation({
		mutationFn: saveReading,
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["comic"] });
			closeModal();
		},
	});

	function closeModal() {
		navigate({ to: returnTo, replace: true, resetScroll: false });
	}

	const onSubmit = (data: ReadingFormData) =>
		saveMutation.mutate({ id: workId, readingId, reading: toSaveReading(data) });

	const hasEditions = work.editions.length > 0;
	return (
		<form onSubmit={handleSubmit(onSubmit)}>
			<Modal className="form dialog-medium" isOpen={true} onClose={closeModal} hasCloseBtn={true}>
				<div className="dialog-header">
					<h2 id="dialog-title">{readingId ? "Modifier" : "Ajouter"} lecture</h2>
				</div>
				<div className="dialog-body single-panel">
					{hasEditions ? (
						<>
							<div className="panel">
								<h3>Infos de la lecture</h3>
								<div className="form-grid">
									<label className="form-field full-width">
										<span>Édition</span>
										<select {...register("editionId", { required: true })}>
											{work.editions.map((edition) => (
												<option key={edition.id} value={edition.id}>
													{editionLabel(edition)}
												</option>
											))}
										</select>
									</label>
									<label className="form-field">
										<span>
											Numéro <span className="req">*</span>
										</span>
										<input
											{...register("number", { validate: (value) => Boolean(value.trim()) })}
											type="text"
											autoComplete="off"
											placeholder="1180 ou 01"
										/>
										{errors.number && <span className="error">Le numéro est obligatoire</span>}
									</label>
									<label className="form-field">
										<span>Unité</span>
										<select {...register("unit")}>
											{ReadingUnitSchema.options.map((value) => (
												<option key={value} value={value}>
													{UNIT_LABELS[value][0]}
												</option>
											))}
										</select>
									</label>
									<label className="form-field">
										<span>Titre</span>
										<input {...register("title")} type="text" autoComplete="off" />
									</label>
									<label className="form-field">
										<span>Date</span>
										<input {...register("date", { required: true })} type="date" />
									</label>
								</div>
							</div>

							<div className="panel">
								<h3>Contexte Tags</h3>
								<div>
									{tags.fields.map((field, index) => (
										<BadgeEdit
											key={field.id}
											icon="fa-solid fa-tag"
											color="white"
											backgroundColor="green"
											className="badge-edit"
											onClickRemove={() => tags.remove(index)}
										>
											<input type="text" {...register(`tags.${index}.value` as const)} />
										</BadgeEdit>
									))}
									<Badge
										icon="fa-solid fa-plus"
										name="Ajouter un tag"
										color="white"
										backgroundColor="unset"
										onClick={() => tags.append({ value: "" })}
										className="badge-add"
									></Badge>
								</div>
							</div>
						</>
					) : (
						<p>Ajoutez d'abord une édition : chaque lecture se fait sur une édition.</p>
					)}
				</div>

				<div className="dialog-footer">
					<MutationError error={saveMutation.error} />
					<button type="button" onClick={closeModal}>
						Annuler
					</button>
					<button type="submit" className="main" disabled={!hasEditions || saveMutation.isPending}>
						Enregistrer
					</button>
				</div>
			</Modal>
		</form>
	);
}
