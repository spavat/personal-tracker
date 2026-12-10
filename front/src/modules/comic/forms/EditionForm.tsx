import { EditionFormatSchema } from "@personal-tracker/shared/comic";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form";

import CreditRows from "../../../components/entities/CreditRows";
import EntitySearchSelect from "../../../components/entities/EntitySearchSelect";
import Modal from "../../../components/modal/Modal";
import MutationError from "../../../components/status/MutationError";
import { languageName } from "../../../utils";
import { saveEdition, workDetailsQuery } from "../api";
import { FORMAT_LABELS } from "../utils";
import { type EditionFormData, toEditionFormData, toSaveEdition } from "./EditionForm.utils";

export default function EditionForm({
	workId,
	editionId,
	returnTo,
}: {
	workId: string;
	editionId?: string;
	returnTo: string;
}) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const { data: work } = useSuspenseQuery(workDetailsQuery(workId));
	const edition = work.editions.find(({ id }) => id === editionId);

	const form = useForm<EditionFormData>({
		// data is loaded before the modal opens: applied once, never overwritten by a background refetch
		defaultValues: toEditionFormData(work, edition),
	});
	const { control, register, handleSubmit } = form;
	const language = useWatch({ control, name: "language" });

	const saveMutation = useMutation({
		mutationFn: saveEdition,
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["comic"] });
			closeModal();
		},
	});

	function closeModal() {
		navigate({ to: returnTo, replace: true, resetScroll: false });
	}

	const onSubmit = (data: EditionFormData) =>
		saveMutation.mutate({ id: workId, editionId, edition: toSaveEdition(data) });

	return (
		<FormProvider {...form}>
			<form onSubmit={handleSubmit(onSubmit)}>
				<Modal className="modal form dialog-medium" isOpen={true} onClose={closeModal} hasCloseBtn={true}>
					<div className="dialog-header">
						<h2 id="dialog-title">{editionId ? "Modifier l'édition" : "Ajouter une édition"}</h2>
					</div>
					<div className="dialog-body single-panel">
						<div className="panel">
							<h3>Édition</h3>
							<div className="form-grid">
								<label className="form-field full-width">
									<span>Titre localisé (si différent de l'œuvre)</span>
									<input
										{...register("title")}
										type="text"
										placeholder={work.title}
										autoComplete="off"
									/>
								</label>
								<label className="form-field">
									<span>Nom de l'édition</span>
									<input
										{...register("name")}
										type="text"
										placeholder="Perfect Edition, Intégrale…"
										autoComplete="off"
									/>
								</label>
								<label className="form-field">
									<span>
										Langue <span className="req">*</span>
									</span>
									<div>
										<input
											{...register("language", { required: true })}
											aria-label="Langue"
											type="text"
											maxLength={2}
											pattern="[a-z]{2}"
											title="Code ISO 639-1 en minuscules : fr, en, ja…"
											autoComplete="off"
										/>{" "}
										{language && languageName(language)}
									</div>
								</label>
								<div className="form-field">
									<span>Éditeur</span>
									<Controller
										control={control}
										name="publisherId"
										render={({ field: { value, onChange } }) => (
											<EntitySearchSelect
												kind="organization"
												value={value}
												onChange={(entityId) => onChange(entityId ?? "")}
												aria-label="Éditeur"
											/>
										)}
									/>
								</div>
								<label className="form-field">
									<span>Format</span>
									<select {...register("format")}>
										<option value="">—</option>
										{EditionFormatSchema.options.map((value) => (
											<option key={value} value={value}>
												{FORMAT_LABELS[value]}
											</option>
										))}
									</select>
								</label>
								<label className="form-field">
									<span>Plateforme</span>
									<input
										{...register("platform")}
										type="text"
										placeholder="MangaPlus, Izneo…"
										autoComplete="off"
									/>
								</label>
								<CreditRows name="translators" label="Traduction" kind="person" />
							</div>
						</div>
					</div>
					<div className="dialog-footer">
						<MutationError error={saveMutation.error} />
						<button type="button" onClick={closeModal}>
							Annuler
						</button>
						<button type="submit" className="main" disabled={saveMutation.isPending}>
							Enregistrer
						</button>
					</div>
				</Modal>
			</form>
		</FormProvider>
	);
}
