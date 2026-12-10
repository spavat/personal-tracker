import type { NodeType } from "@personal-tracker/shared/link";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Controller, useFieldArray, useFormContext, useWatch } from "react-hook-form";

import { linkLabelsQuery } from "./link-api";
import { type LinkInput } from "./NodeLinkRows.utils";
import NodeSearchSelect from "./NodeSearchSelect";

// The <datalist> of the labels already given, suggested by every label input
const LABELS_LIST_ID = "link-labels";

const TYPES: Array<{ value: NodeType; label: string }> = [
	{ value: "entity", label: "Entité" },
	{ value: "book", label: "Livre" },
	{ value: "book_series", label: "Série de livres" },
	{ value: "book_edition", label: "Édition" },
	{ value: "program", label: "Émission" },
	{ value: "episode", label: "Épisode" },
	{ value: "show_work", label: "Œuvre" },
	{ value: "show_spectacle", label: "Spectacle" },
	{ value: "show_place", label: "Lieu" },
	{ value: "album", label: "Album" },
	{ value: "game", label: "Jeu vidéo" },
];

function LinkRow({ name, index, onRemove }: { name: string; index: number; onRemove: () => void }) {
	const { control, register, setValue, getValues } = useFormContext();
	const type = useWatch({ control, name: `${name}.${index}.type` });
	// the detail is hidden, unless already given
	const [detailOpen, setDetailOpen] = useState(() => Boolean(getValues(`${name}.${index}.detail`)));
	const rowLabel = `Lien ${index + 1}`;

	return (
		<>
			<div className="full-fields-row">
				<button
					type="button"
					onClick={() => setDetailOpen(!detailOpen)}
					aria-expanded={detailOpen}
					aria-label={`${rowLabel} : détails`}
					title={detailOpen ? "Masquer les détails" : "Afficher les détails"}
				>
					<i className={`fa-solid ${detailOpen ? "fa-chevron-down" : "fa-chevron-right"}`}></i>
				</button>
				<select
					{...register(`${name}.${index}.type`, {
						// another type: the node picked is not of it
						onChange: () => setValue(`${name}.${index}.node`, null),
					})}
					aria-label={`${rowLabel} : type`}
				>
					{TYPES.map(({ value, label }) => (
						<option key={value} value={value}>
							{label}
						</option>
					))}
				</select>
				<Controller
					control={control}
					name={`${name}.${index}.node`}
					render={({ field: { value, onChange } }) => (
						<NodeSearchSelect type={type} value={value} onChange={onChange} aria-label={rowLabel} />
					)}
				/>
				<input
					type="text"
					{...register(`${name}.${index}.label`)}
					list={LABELS_LIST_ID}
					maxLength={100}
					placeholder="Relation (sujet, adaptation…)"
					aria-label={`${rowLabel} : relation`}
				/>
				<button type="button" onClick={onRemove} title="Supprimer" aria-label={`${rowLabel} : supprimer`}>
					<i className="fa-regular fa-trash-can"></i>
				</button>
			</div>
			{detailOpen && (
				<div className="full-fields-row">
					<input
						type="text"
						className="flex"
						{...register(`${name}.${index}.detail`)}
						maxLength={100}
						placeholder="Précision (chapitre 3, 12:30…)"
						aria-label={`${rowLabel} : précision`}
					/>
				</div>
			)}
		</>
	);
}

// The outgoing links of the node a form edits, saved with it (see toSaveLinks)
export default function NodeLinkRows({ name }: { name: string }) {
	const { control } = useFormContext();
	// the rows have their own id (the saved link's)
	const { fields, append, remove } = useFieldArray({ control, name, keyName: "key" });
	const { data: labels = [] } = useQuery(linkLabelsQuery());

	return (
		<div className="form-field full-width">
			<datalist id={LABELS_LIST_ID}>
				{labels.map((label) => (
					<option key={label} value={label} />
				))}
			</datalist>
			{fields.map((field, index) => (
				<LinkRow key={field.key} name={name} index={index} onRemove={() => remove(index)} />
			))}
			<div>
				<button
					type="button"
					onClick={() => append({ type: "book", node: null, label: "", detail: "" } satisfies LinkInput)}
				>
					<i className="fa-regular fa-plus"></i> Ajouter un lien
				</button>
			</div>
		</div>
	);
}
