import { useQuery } from "@tanstack/react-query";
import { useFieldArray, useFormContext } from "react-hook-form";

import Badge from "../../../components/display/Badge";
import BadgeEdit from "../../../components/form/BadgeEdit";
import { spectacleTagsQuery } from "../api";
import { SPECTACLE_TYPE_LABELS } from "../constants";
import { type SpectacleInfoForm } from "./SpectacleInfoForm.utils";

export default function SpectacleInfoFormComponent() {
	const {
		register,
		control,
		formState: { errors },
	} = useFormContext<SpectacleInfoForm>();
	const {
		fields: fieldsLinks,
		append: appendLink,
		remove: removeLink,
	} = useFieldArray({
		control: control,
		name: "spectacle.links",
	});
	const tags = useFieldArray({ control, name: "spectacle.tags" });
	const { data: knownTags } = useQuery(spectacleTagsQuery());

	return (
		<>
			<div className="panel">
				<h3>Général</h3>
				<div className="form-grid">
					<label className="form-field full-width">
						<span>
							Nom <span className="req">*</span>
						</span>
						<input {...register("spectacle.name", { required: true })} type="text" autoComplete="off" />
						{errors.spectacle?.name && <span className="error">Le nom est obligatoire</span>}
					</label>
					<label className="form-field full-width">
						<span>Description</span>
						<textarea {...register("spectacle.description")} rows={5} />
					</label>
					<label className="form-field full-width">
						<span>Source de la description</span>
						<input {...register("spectacle.descriptionSource")} type="url" autoComplete="off" />
						{errors.spectacle?.descriptionSource && <span className="error">URL invalide</span>}
					</label>
				</div>
			</div>

			<div className="panel">
				<h3>Classification</h3>
				<div className="form-grid">
					<label className="form-field">
						<span>Type</span>
						<select {...register("spectacle.type")}>
							<option value="">Non renseigné</option>
							{Object.entries(SPECTACLE_TYPE_LABELS).map(([value, label]) => (
								<option key={value} value={value}>
									{label}
								</option>
							))}
						</select>
					</label>
					<div className="form-field full-width">
						<span>Tags</span>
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
									<input
										type="text"
										list="spectacle-tags"
										aria-label={`Tag ${index + 1}`}
										autoComplete="off"
										{...register(`spectacle.tags.${index}.value` as const)}
									/>
								</BadgeEdit>
							))}
							<Badge
								icon="fa-solid fa-plus"
								name="Ajouter un tag"
								color="white"
								backgroundColor="unset"
								onClick={() => tags.append({ value: "" })}
								className="badge-add"
							/>
						</div>
						<datalist id="spectacle-tags">
							{knownTags?.map((tag) => (
								<option key={tag} value={tag} />
							))}
						</datalist>
					</div>
				</div>
			</div>

			<div className="panel">
				<h3>Liens</h3>
				<div>
					{fieldsLinks.map((field, index) => (
						<div key={field.id} className="full-fields-row">
							<input
								style={{ width: "40%" }}
								type="text"
								placeholder="Libellé"
								{...register(`spectacle.links.${index}.label` as const)}
							/>
							<input
								type="url"
								placeholder="https://"
								{...register(`spectacle.links.${index}.url` as const)}
								autoComplete="off"
								className="flex"
							/>
							<button type="button" onClick={() => removeLink(index)} title="Supprimer">
								<i className="fa-regular fa-trash-can"></i>
							</button>
						</div>
					))}
					{errors.spectacle?.links && <span className="error">Libellé et URL valide obligatoires</span>}
					<button type="button" onClick={() => appendLink({ label: "", url: "" })}>
						<i className="fa-regular fa-plus"></i> Ajouter un lien
					</button>
				</div>
			</div>

			<div className="panel">
				<h3>Programme</h3>
				<label className="form-field full-width">
					<span className="smalltext">
						Markdown : <code># Acte 1</code>, <code>- Titre</code>, <code>*(chanson)*</code>
					</span>
					<textarea {...register("spectacle.tracklist")} rows={9} className="tracklist-input" />
				</label>
			</div>
		</>
	);
}
