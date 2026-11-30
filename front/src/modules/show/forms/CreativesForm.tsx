import type { EntityKind } from "@personal-tracker/shared/entity";
import type { CreativeCategory } from "@personal-tracker/shared/show";

import { RestrictToVerticalAxis } from "@dnd-kit/abstract/modifiers";
import { DragDropProvider } from "@dnd-kit/react";
import { isSortable, useSortable } from "@dnd-kit/react/sortable";
import { type ComponentProps, useRef } from "react";
import { Controller, useFieldArray, useForm, useFormContext, useWatch } from "react-hook-form";

import EntitySearchSelect from "../../../components/EntitySearchSelect";
import { CREATIVE_CATEGORY_LABELS } from "../constants";
import { CreativeInput, CreativesForm } from "./CreativesForm.utils";

const CATEGORIES = Object.entries(CREATIVE_CATEGORY_LABELS) as Array<[CreativeCategory, string]>;

const KINDS: Array<{ value: EntityKind; label: string }> = [
	{ value: "person", label: "Personne" },
	{ value: "group", label: "Groupe" },
	{ value: "organization", label: "Organisation" },
];

function CategorySelect(props: ComponentProps<"select">) {
	return (
		<select {...props}>
			{CATEGORIES.map(([value, label]) => (
				<option key={value} value={value}>
					{label}
				</option>
			))}
		</select>
	);
}

function KindSelect(props: ComponentProps<"select">) {
	return (
		<select {...props}>
			{KINDS.map(({ value, label }) => (
				<option key={value} value={value}>
					{label}
				</option>
			))}
		</select>
	);
}

function CreativeRow({ id, index, onRemove }: { id: string; index: number; onRemove: () => void }) {
	const { control, register, setValue, formState } = useFormContext<CreativesForm>();
	const handleRef = useRef(null);
	const { ref } = useSortable({
		id: `creative-${id}`,
		index,
		handle: handleRef,
		modifiers: [RestrictToVerticalAxis],
	});
	const kind = useWatch({ control, name: `creatives.${index}.kind` });
	const missingEntity = !!formState.errors.creatives?.[index]?.entityId;

	return (
		<tr ref={ref}>
			<td className="smalltext monospace">#{index + 1}</td>
			<td>
				<CategorySelect {...register(`creatives.${index}.category`)} aria-label={`Catégorie ${index + 1}`} />
			</td>
			<td>
				<input
					type="text"
					{...register(`creatives.${index}.label`)}
					placeholder="Comme au programme"
					aria-label={`Libellé ${index + 1}`}
				/>
			</td>
			<td>
				<input type="checkbox" {...register(`creatives.${index}.main`)} aria-label={`Principal ${index + 1}`} />
			</td>
			<td>
				<KindSelect
					{...register(`creatives.${index}.kind`, {
						// another kind: the entity picked is not of it
						onChange: () => setValue(`creatives.${index}.entityId`, null),
					})}
					aria-label={`Type ${index + 1}`}
				/>
			</td>
			<td className={missingEntity ? "error" : undefined}>
				<Controller
					control={control}
					name={`creatives.${index}.entityId`}
					rules={{ required: true }}
					render={({ field: { value, onChange } }) => (
						<EntitySearchSelect
							kind={kind}
							value={value}
							onChange={(entityId) => onChange(entityId)}
							aria-label={`Entité ${index + 1}`}
						/>
					)}
				/>
			</td>
			<td>
				<button type="button" onClick={onRemove} title="Supprimer">
					<i className="fa-regular fa-trash-can"></i>
				</button>
			</td>
			<td>
				<i className="fa-solid fa-grip-vertical" ref={handleRef}></i>
			</td>
		</tr>
	);
}

const NEW_ROW: Omit<CreativeInput, "id"> = {
	entityId: null,
	kind: "person",
	category: "direction",
	label: "",
	main: true,
};

// The creative team, one row per entity and function, in display order
export default function CreativesFormComponent() {
	const { control, formState } = useFormContext<CreativesForm>();
	const { fields, append, remove, move } = useFieldArray({ control, name: "creatives" });

	// the row being added: its category and kind stay for the next one
	const newRow = useForm<Omit<CreativeInput, "id">>({ defaultValues: NEW_ROW });
	const newKind = useWatch({ control: newRow.control, name: "kind" });
	const newEntityId = useWatch({ control: newRow.control, name: "entityId" });

	const addRow = newRow.handleSubmit((values) => {
		if (!values.entityId) return;
		append(values);
		newRow.reset({ ...NEW_ROW, category: values.category, kind: values.kind });
	});

	return (
		<>
			<table className="list casting creatives alternate">
				<thead>
					<tr>
						<th></th>
						<th>Catégorie</th>
						<th>Libellé</th>
						<th>Principal</th>
						<th>Type</th>
						<th>Entité</th>
						<th>Actions</th>
						<th></th>
					</tr>
				</thead>
				<DragDropProvider
					onDragEnd={(event) => {
						const { source } = event.operation ?? {};
						if (isSortable(source) && source.index !== source.initialIndex) {
							move(source.initialIndex, source.index);
						}
					}}
				>
					<tbody>
						{fields.map((field, index) => (
							<CreativeRow key={field.id} id={field.id} index={index} onRemove={() => remove(index)} />
						))}
						{fields.length === 0 && (
							<tr>
								<td className="empty-table" colSpan={8}>
									Aucun crédit enregistré
								</td>
							</tr>
						)}
					</tbody>
				</DragDropProvider>
				<tfoot>
					<tr
						className="add-in-footer"
						onKeyDown={(e) => {
							if (e.key === "Enter") {
								e.preventDefault();
								addRow();
							}
						}}
					>
						<td></td>
						<td>
							<CategorySelect {...newRow.register("category")} aria-label="Catégorie du nouveau crédit" />
						</td>
						<td>
							<input
								type="text"
								{...newRow.register("label")}
								placeholder="Comme au programme"
								autoComplete="off"
								aria-label="Libellé du nouveau crédit"
							/>
						</td>
						<td>
							<input
								type="checkbox"
								{...newRow.register("main")}
								aria-label="Principal du nouveau crédit"
							/>
						</td>
						<td>
							<KindSelect
								{...newRow.register("kind", { onChange: () => newRow.setValue("entityId", null) })}
								aria-label="Type du nouveau crédit"
							/>
						</td>
						<td>
							<EntitySearchSelect
								kind={newKind}
								value={newEntityId}
								onChange={(entityId) => newRow.setValue("entityId", entityId)}
								aria-label="Entité du nouveau crédit"
							/>
						</td>
						<td>
							<button type="button" onClick={addRow} disabled={!newEntityId}>
								<i className="fa-regular fa-plus"></i> Ajouter
							</button>
						</td>
						<td></td>
					</tr>
				</tfoot>
			</table>
			{formState.errors.creatives && <p className="error">Chaque crédit doit avoir une entité.</p>}
		</>
	);
}
