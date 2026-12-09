import { useFieldArray, useFormContext } from "react-hook-form";

import Badge from "../../../components/display/Badge";
import BadgeEdit from "../../../components/form/BadgeEdit";
import { type ListeningInput, toNumberOrNull } from "./music-form.utils";

// The fields of one listening: its date, the minutes listened when not the whole album, its context tags
export default function ListeningFields() {
	const {
		control,
		register,
		formState: { errors },
	} = useFormContext<ListeningInput>();
	const { fields, append, remove } = useFieldArray({ control, name: "contextTags" });

	return (
		<>
			<div className="form-grid">
				<label className="form-field">
					<span>
						Date d'écoute <span className="req">*</span>
					</span>
					<input {...register("date", { required: true })} type="date" autoComplete="off" />
					{errors.date && <span className="error">La date est obligatoire</span>}
				</label>
				<label className="form-field">
					<span>Durée écoutée (min)</span>
					<input
						{...register("duration", { setValueAs: toNumberOrNull, min: 1 })}
						type="number"
						autoComplete="off"
						placeholder="Album entier"
					/>
				</label>
			</div>
			<h4>Contexte Tags</h4>
			<div>
				{fields.map((field, index) => (
					<BadgeEdit
						key={field.id}
						icon="fa-solid fa-tag"
						color="white"
						backgroundColor="green"
						className="badge-edit"
						onClickRemove={() => remove(index)}
					>
						<input type="text" {...register(`contextTags.${index}.value` as const)} />
					</BadgeEdit>
				))}
				<Badge
					icon="fa-solid fa-plus"
					name="Ajouter un tag"
					color="white"
					backgroundColor="unset"
					onClick={() => append({ value: "" })}
					className="badge-add"
				></Badge>
			</div>
		</>
	);
}
