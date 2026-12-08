import {
	ComicKindSchema,
	ComicStatusSchema,
	ContributorRoleSchema,
	DemographicSchema,
	EditionFormatSchema,
	type Work,
} from "@personal-tracker/shared/comic";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";

import Badge from "../../../components/display/Badge";
import EntitySearchSelect from "../../../components/entities/EntitySearchSelect";
import BadgeEdit from "../../../components/form/BadgeEdit";
import ImageDropZone from "../../../components/form/ImageDropZone";
import Modal from "../../../components/modal/Modal";
import MutationError from "../../../components/status/MutationError";
import { useOptionalSuspenseQuery } from "../../../hooks/use-optional-suspense-query";
import { languageName } from "../../../utils";
import { saveWork, workDetailsQuery } from "../api";
import { coverSrc, readImageFile } from "../images";
import { DEMOGRAPHIC_LABELS, FORMAT_LABELS, KIND_LABELS, ROLE_LABELS, STATUS_LABELS } from "../utils";
import { toFirstEdition, toSaveWork, toWorkFormData, type WorkFormData } from "./WorkForm.utils";

export default function WorkForm({ workId, returnTo }: { workId?: string; returnTo: string }) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const work = useOptionalSuspenseQuery(workId ? workDetailsQuery(workId) : undefined);

	const {
		control,
		register,
		handleSubmit,
		setValue,
		formState: { errors },
	} = useForm<WorkFormData>({
		// data is loaded before the modal opens: applied once, never overwritten by a background refetch
		defaultValues: toWorkFormData(work),
	});
	const contributors = useFieldArray({ control, name: "contributors" });
	const genres = useFieldArray({ control, name: "genres" });
	const links = useFieldArray({ control, name: "links" });
	const [kind, editionLanguage, cover] = useWatch({ control, name: ["kind", "edition.language", "cover"] });

	const saveMutation = useMutation({
		mutationFn: saveWork,
		onSuccess: (saved: Work) => {
			queryClient.invalidateQueries({ queryKey: ["comic"] });
			if (workId) {
				closeModal();
			} else {
				navigate({ to: "/comic/work/$workId", params: { workId: saved.id }, replace: true });
			}
		},
	});

	function closeModal() {
		navigate({ to: returnTo, replace: true, resetScroll: false });
	}

	const onSubmit = (data: WorkFormData) =>
		saveMutation.mutate({
			id: workId,
			work: toSaveWork(data),
			edition: workId ? undefined : toFirstEdition(data),
		});

	return (
		<form onSubmit={handleSubmit(onSubmit)}>
			<Modal className="modal form dialog-medium" isOpen={true} onClose={closeModal} hasCloseBtn={true}>
				<div className="dialog-header">
					<h2 id="dialog-title">{workId ? "Modifier l'œuvre" : "Ajouter une œuvre"}</h2>
				</div>
				<div className="dialog-body single-panel">
					<div className="panel">
						<h3>Général</h3>
						<div className="form-grid">
							<label className="form-field full-width">
								<span>
									Titre <span className="req">*</span>
								</span>
								<input
									{...register("title", { validate: (value) => Boolean(value.trim()) })}
									type="text"
									autoComplete="off"
								/>
								{errors.title && <span className="error">Le titre est obligatoire</span>}
							</label>
							<label className="form-field full-width">
								<span>Autre titre</span>
								<input {...register("altTitle")} type="text" autoComplete="off" />
							</label>
							<label className="form-field">
								<span>Type</span>
								<select {...register("kind")}>
									{ComicKindSchema.options.map((value) => (
										<option key={value} value={value}>
											{KIND_LABELS[value]}
										</option>
									))}
								</select>
							</label>
							{kind === "manga" && (
								<label className="form-field">
									<span>Démographie</span>
									<select {...register("demographic")}>
										<option value="">—</option>
										{DemographicSchema.options.map((value) => (
											<option key={value} value={value}>
												{DEMOGRAPHIC_LABELS[value]}
											</option>
										))}
									</select>
								</label>
							)}
							<label className="form-field">
								<span>Statut lecture</span>
								<select {...register("status")}>
									{ComicStatusSchema.options.map((value) => (
										<option key={value} value={value}>
											{STATUS_LABELS[value]}
										</option>
									))}
								</select>
							</label>
							<div className="form-field">
								<span>Éditeur original</span>
								<Controller
									control={control}
									name="publisherId"
									render={({ field: { value, onChange } }) => (
										<EntitySearchSelect
											kind="organization"
											value={value}
											onChange={(entityId) => onChange(entityId ?? "")}
											aria-label="Éditeur original"
										/>
									)}
								/>
							</div>
						</div>
					</div>

					<div className="panel">
						<h3>Couverture</h3>
						<div className="form-grid">
							<div className="form-field full-width">
								{/* the current cover, left of the zone that replaces it (dropped, picked or pasted) */}
								<div className="cover-input">
									{cover && <img src={coverSrc(cover)} alt="Couverture" className="cover-preview" />}
									<ImageDropZone
										onImage={async (file) =>
											setValue("cover", await readImageFile(file), { shouldDirty: true })
										}
									/>
								</div>
								<div className="full-fields-row">
									<input
										{...register("cover")}
										type="text"
										placeholder="ou https://…"
										aria-label="URL de la couverture"
										autoComplete="off"
										className="flex"
									/>
									{cover && (
										<button
											type="button"
											onClick={() => setValue("cover", "", { shouldDirty: true })}
											title="Retirer la couverture"
										>
											<i className="fa-regular fa-trash-can"></i>
										</button>
									)}
								</div>
							</div>
						</div>
					</div>

					<div className="panel">
						<h3>Auteur·ices</h3>
						<div className="form-grid">
							<div className="form-field full-width">
								{contributors.fields.map((field, index) => (
									<div key={field.id} className="full-fields-row">
										<select
											{...register(`contributors.${index}.role` as const)}
											aria-label={`Rôle ${index + 1}`}
										>
											{ContributorRoleSchema.options.map((value) => (
												<option key={value} value={value}>
													{ROLE_LABELS[value]}
												</option>
											))}
										</select>
										<Controller
											control={control}
											name={`contributors.${index}.entityId`}
											render={({ field: { value, onChange } }) => (
												<EntitySearchSelect
													kind="person"
													value={value}
													onChange={(entityId) => onChange(entityId ?? "")}
													aria-label={`Auteur·ice ${index + 1}`}
												/>
											)}
										/>
										<input
											type="text"
											{...register(`contributors.${index}.creditedAs` as const)}
											placeholder="Crédité·e comme"
											aria-label={`Auteur·ice ${index + 1} crédité·e comme`}
										/>
										<button
											type="button"
											onClick={() => contributors.remove(index)}
											title="Supprimer"
										>
											<i className="fa-regular fa-trash-can"></i>
										</button>
									</div>
								))}
								<div>
									<button
										type="button"
										onClick={() =>
											contributors.append({ role: "author", entityId: "", creditedAs: "" })
										}
										title="Ajouter un·e auteur·ice"
									>
										<i className="fa-regular fa-plus"></i>
									</button>
								</div>
							</div>
						</div>
					</div>

					{!workId && (
						<div className="panel">
							<h3>Première édition</h3>
							<div className="form-grid">
								<label className="form-field">
									<span>Langue</span>
									<div>
										<input
											{...register("edition.language")}
											aria-label="Langue de l'édition"
											type="text"
											maxLength={2}
											pattern="[a-z]{2}"
											title="Code ISO 639-1 en minuscules : fr, en, ja… Vide : pas d'édition"
											autoComplete="off"
										/>{" "}
										{editionLanguage && languageName(editionLanguage)}
									</div>
								</label>
								<label className="form-field">
									<span>Format</span>
									<select {...register("edition.format")}>
										<option value="">—</option>
										{EditionFormatSchema.options.map((value) => (
											<option key={value} value={value}>
												{FORMAT_LABELS[value]}
											</option>
										))}
									</select>
								</label>
								<div className="form-field">
									<span>Éditeur de l'édition</span>
									<Controller
										control={control}
										name="edition.publisherId"
										render={({ field: { value, onChange } }) => (
											<EntitySearchSelect
												kind="organization"
												value={value}
												onChange={(entityId) => onChange(entityId ?? "")}
												aria-label="Éditeur de l'édition"
											/>
										)}
									/>
								</div>
							</div>
						</div>
					)}

					<div className="panel">
						<h3>Genres</h3>
						<div>
							{genres.fields.map((field, index) => (
								<BadgeEdit
									key={field.id}
									icon="fa-solid fa-tag"
									color="white"
									backgroundColor="green"
									className="badge-edit"
									onClickRemove={() => genres.remove(index)}
								>
									<input type="text" {...register(`genres.${index}.value` as const)} />
								</BadgeEdit>
							))}
							<Badge
								icon="fa-solid fa-plus"
								name="Ajouter un genre"
								color="white"
								backgroundColor="unset"
								onClick={() => genres.append({ value: "" })}
								className="badge-add"
							></Badge>
						</div>
					</div>

					<div className="panel">
						<h3>Liens</h3>
						{links.fields.map((field, index) => (
							<div key={field.id} className="full-fields-row">
								<input
									type="text"
									{...register(`links.${index}.value` as const, {
										validate: (v) => !v.trim() || URL.canParse(v.trim()),
									})}
									placeholder="https://…"
									aria-label={`Lien ${index + 1}`}
									autoComplete="off"
									className="flex"
								/>
								<button type="button" onClick={() => links.remove(index)} title="Supprimer">
									<i className="fa-regular fa-trash-can"></i>
								</button>
								{errors.links?.[index] && <span className="error">URL invalide</span>}
							</div>
						))}
						<button type="button" onClick={() => links.append({ value: "" })}>
							<i className="fa-regular fa-plus"></i> Ajouter un lien
						</button>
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
	);
}
