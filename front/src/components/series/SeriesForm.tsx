import { RestrictToVerticalAxis } from "@dnd-kit/abstract/modifiers";
import { DragDropProvider } from "@dnd-kit/react";
import { isSortable, useSortable } from "@dnd-kit/react/sortable";
import { useRef } from "react";
import { type Control, Controller, useFieldArray, useForm, type UseFormRegister, useWatch } from "react-hook-form";

import SearchSelect from "../form/SearchSelect";
import Modal from "../modal/Modal";
import MutationError from "../status/MutationError";
import { ancestorIds, nextSeriesLabel } from "./SeriesForm.utils";

// a member of the domain (a book, a comic work) or a sub-series
export type SeriesItemKind = "member" | "series";
export type SeriesFormData = {
	title: string;
	// the direct items of the series, in its order (refId: the member's or the sub-series' id)
	items: Array<{ kind: SeriesItemKind; refId: string; positionLabel: string }>;
};
// what the series holds, as the form shows it
export type SeriesMemberLabels = {
	// "Livre", "Œuvre"
	one: string;
	add: string;
	none: string;
	icon: string;
};
type SavedItem = { kind: SeriesItemKind; refId: string; positionLabel: string | null };

// The modal form of a series of any domain: its title and its items, reordered by drag and drop.
// The domain gives the members to pick, all its series (a series can't hold itself nor a series holding it) and
// saves the items it gets.
export default function SeriesForm({
	seriesId,
	defaultValues,
	members,
	allSeries,
	labels,
	onSave,
	mutation,
	onClose,
}: {
	seriesId?: string;
	defaultValues: SeriesFormData;
	members: Array<{ id: string; name: string }>;
	allSeries: Array<{ id: string; title: string; parents: Array<{ id: string }> }>;
	labels: SeriesMemberLabels;
	onSave: (series: { title: string; items: SavedItem[] }) => void;
	mutation: { error: Error | null; isPending: boolean };
	onClose: () => void;
}) {
	// data is loaded before the modal opens: applied once, never overwritten by a background refetch
	const {
		control,
		register,
		handleSubmit,
		formState: { errors },
	} = useForm<SeriesFormData>({ defaultValues });
	const { fields, append, remove, move } = useFieldArray({ control, name: "items" });
	const rows = useWatch({ control, name: "items" });

	// a member or a sub-series is only once in a series; a series can't hold itself nor a series holding it
	const pickedIds = (kind: SeriesItemKind, index: number) =>
		new Set(rows.filter((row, i) => row.kind === kind && i !== index).map((row) => row.refId));
	const notHoldable = seriesId ? new Set([seriesId, ...ancestorIds(seriesId, allSeries)]) : new Set<string>();
	function choices(kind: SeriesItemKind, index: number) {
		const picked = pickedIds(kind, index);
		return kind === "member"
			? members.filter((member) => !picked.has(member.id))
			: allSeries
					.filter((item) => !picked.has(item.id) && !notHoldable.has(item.id))
					.map((item) => ({ id: item.id, name: item.title }));
	}

	function addItem(kind: SeriesItemKind) {
		append(
			{ kind, refId: "", positionLabel: nextSeriesLabel(rows.map((row) => row.positionLabel)) },
			// the picker of the new row, not its label
			{ focusName: `items.${fields.length}.refId` },
		);
	}

	function onSubmit(data: SeriesFormData) {
		onSave({
			title: data.title.trim(),
			// a row left without member or series is dropped
			items: data.items
				.filter(({ refId }) => refId)
				.map(({ kind, refId, positionLabel }) => ({
					kind,
					refId,
					positionLabel: positionLabel.trim() || null,
				})),
		});
	}

	return (
		<form onSubmit={handleSubmit(onSubmit)}>
			<Modal className={"modal form dialog-medium"} isOpen={true} onClose={onClose} hasCloseBtn={true}>
				<div className="dialog-header">
					<h2 id="dialog-title">{seriesId ? "Modifier la série" : "Ajouter une série"}</h2>
				</div>
				<div className="dialog-body">
					<div className="panel">
						<h3>Général</h3>
						<div className="form-grid">
							<label className="form-field full-width">
								<span>
									Titre <span className="req">*</span>
								</span>
								<input
									{...register("title", { validate: (v) => v.trim() !== "" })}
									type="text"
									autoComplete="off"
								/>
								{errors.title && <span className="error">Le titre est obligatoire</span>}
							</label>
						</div>
					</div>
					<div className="panel">
						<h3>Contenu</h3>
						<DragDropProvider
							onDragEnd={(event) => {
								const { source } = event.operation ?? {};
								if (isSortable(source) && source.index !== source.initialIndex) {
									move(source.initialIndex, source.index);
								}
							}}
						>
							<ul className="series-items">
								{fields.map((field, index) => (
									<SeriesItemRow
										key={field.id}
										id={field.id}
										index={index}
										kind={field.kind}
										labels={labels}
										control={control}
										register={register}
										onRemove={() => remove(index)}
										choices={choices(field.kind, index)}
									/>
								))}
							</ul>
						</DragDropProvider>
						<div className="full-fields-row">
							<button type="button" onClick={() => addItem("member")}>
								<i className="fa-regular fa-plus"></i> {labels.add}
							</button>
							<button type="button" onClick={() => addItem("series")}>
								<i className="fa-regular fa-plus"></i> Ajouter une série
							</button>
						</div>
					</div>
				</div>
				<div className="dialog-footer">
					<MutationError error={mutation.error} />
					<button type="button" onClick={onClose}>
						Annuler
					</button>
					<button type="submit" className="main" disabled={mutation.isPending}>
						Enregistrer
					</button>
				</div>
			</Modal>
		</form>
	);
}

// a member or a sub-series; its own items are edited on its page
function SeriesItemRow({
	id,
	index,
	kind,
	labels,
	control,
	register,
	onRemove,
	choices,
}: {
	id: string;
	index: number;
	kind: SeriesItemKind;
	labels: SeriesMemberLabels;
	control: Control<SeriesFormData>;
	register: UseFormRegister<SeriesFormData>;
	onRemove: () => void;
	choices: Array<{ id: string; name: string }>;
}) {
	const handleRef = useRef(null);
	const { ref } = useSortable({
		id: `series-item-${id}`,
		index,
		handle: handleRef,
		modifiers: [RestrictToVerticalAxis],
	});
	const what = kind === "member" ? labels.one : "Série";

	return (
		<li ref={ref} className="full-fields-row">
			<i className="fa-solid fa-grip-vertical drag-handle" ref={handleRef} title="Déplacer"></i>
			<i className={kind === "member" ? labels.icon : "fa-solid fa-layer-group"} title={what}></i>
			<Controller
				control={control}
				name={`items.${index}.refId`}
				render={({ field: { value, onChange, ref } }) => (
					<SearchSelect
						inputRef={ref}
						items={choices}
						value={value}
						onChange={(refId) => onChange(refId ?? "")}
						emptyLabel={kind === "member" ? labels.none : "Aucune série"}
						aria-label={`${what} ${index + 1}`}
					/>
				)}
			/>
			<input
				type="text"
				{...register(`items.${index}.positionLabel`)}
				placeholder="N°"
				aria-label={`Numéro ${index + 1}`}
				className="series-label-input"
			/>
			<button type="button" onClick={onRemove} title="Retirer">
				<i className="fa-regular fa-trash-can"></i>
			</button>
		</li>
	);
}
