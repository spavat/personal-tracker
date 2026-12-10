import type { EntityKind } from "@personal-tracker/shared/entity";

import { GameContributorRoleSchema } from "@personal-tracker/shared/game";
import { useState } from "react";
import { Controller, useFieldArray, useFormContext, useWatch } from "react-hook-form";

import EntitySearchSelect from "../../../components/entities/EntitySearchSelect";
import { ROLE_LABELS } from "../utils";
import { type GameInputs, NEW_CREDIT } from "./GameForm.utils";

const KINDS: Array<{ value: EntityKind; label: string }> = [
	{ value: "organization", label: "Organisation" },
	{ value: "person", label: "Personne" },
	{ value: "group", label: "Groupe" },
];

function CreditRow({ index, onRemove }: { index: number; onRemove: () => void }) {
	const { control, register, setValue, getValues } = useFormContext<GameInputs>();
	const kind = useWatch({ control, name: `game.contributors.${index}.kind` });
	// the printed name is hidden, unless already given
	const [detailsOpen, setDetailsOpen] = useState(() => Boolean(getValues(`game.contributors.${index}.creditedAs`)));
	const label = `Crédit ${index + 1}`;

	return (
		<>
			<div className="full-fields-row">
				<button
					type="button"
					onClick={() => setDetailsOpen(!detailsOpen)}
					aria-expanded={detailsOpen}
					aria-label={`${label} : détails`}
					title={detailsOpen ? "Masquer les détails" : "Afficher les détails"}
				>
					<i className={`fa-solid ${detailsOpen ? "fa-chevron-down" : "fa-chevron-right"}`}></i>
				</button>
				<select {...register(`game.contributors.${index}.role`)} aria-label={`${label} : rôle`}>
					{GameContributorRoleSchema.options.map((role) => (
						<option key={role} value={role}>
							{ROLE_LABELS[role]}
						</option>
					))}
				</select>
				<select
					{...register(`game.contributors.${index}.kind`, {
						// another kind: the entity picked is not of it
						onChange: () => setValue(`game.contributors.${index}.entityId`, ""),
					})}
					aria-label={`${label} : type`}
				>
					{KINDS.map(({ value, label: kindLabel }) => (
						<option key={value} value={value}>
							{kindLabel}
						</option>
					))}
				</select>
				<Controller
					control={control}
					name={`game.contributors.${index}.entityId`}
					render={({ field: { value, onChange } }) => (
						<EntitySearchSelect
							kind={kind ?? "organization"}
							value={value}
							onChange={(entityId) => onChange(entityId ?? "")}
							aria-label={label}
						/>
					)}
				/>
				<button type="button" onClick={onRemove} title="Supprimer">
					<i className="fa-regular fa-trash-can"></i>
				</button>
			</div>
			{detailsOpen && (
				<div className="full-fields-row">
					<input
						type="text"
						className="flex"
						{...register(`game.contributors.${index}.creditedAs`)}
						placeholder="Crédité·e comme"
						aria-label={`${label} crédité·e comme`}
					/>
				</div>
			)}
		</>
	);
}

// The credits of a game (developers, publishers…), none required
export default function CreditRows() {
	const { control } = useFormContext<GameInputs>();
	const { fields, append, remove } = useFieldArray({ control, name: "game.contributors" });

	return (
		<div className="form-field full-width">
			<span>Crédits</span>
			{fields.map((field, index) => (
				<CreditRow key={field.id} index={index} onRemove={() => remove(index)} />
			))}
			<div>
				<button type="button" onClick={() => append({ ...NEW_CREDIT })}>
					<i className="fa-regular fa-plus"></i> Ajouter un crédit
				</button>
			</div>
		</div>
	);
}
