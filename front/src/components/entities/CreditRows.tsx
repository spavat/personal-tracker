import type { Entity, EntityKind } from "@personal-tracker/shared/entity";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { Controller, useFieldArray, useFormContext, useWatch } from "react-hook-form";

import SearchSelect from "../form/SearchSelect";
import MutationError from "../status/MutationError";
import { allEntitiesQuery, entitiesQuery, saveEntity } from "./entity-api";
import { KIND_LABELS } from "./entity-kinds";
import EntitySearchSelect from "./EntitySearchSelect";

export interface CreditRole {
	value: string;
	label: string;
	// the kind a new row of this role picks first (unless the list's kind is fixed)
	kind?: EntityKind;
}

// More fields of a row, in its folded details next to "credited as"
export interface CreditDetails {
	// the row's fields they edit: a new row starts them empty, a filled one unfolds the details
	fields: Array<string>;
	render: (path: string, rowLabel: string) => ReactNode;
}

const DEFAULT_KINDS: Array<EntityKind> = ["person", "group", "organization"];

// Edits the picked entity itself (every work crediting it sees the change). Another kind keeps its credits; a list
// of a fixed kind doesn't offer it (the row could not follow).
function EntityEditor({
	entity,
	kinds,
	onDone,
}: {
	entity: Entity;
	// none: the kind is fixed
	kinds?: Array<EntityKind>;
	onDone: (kind: EntityKind) => void;
}) {
	const queryClient = useQueryClient();
	const [name, setName] = useState(entity.name);
	const [kind, setKind] = useState(entity.kind);
	const [sortName, setSortName] = useState(entity.sortName ?? "");
	const saveMutation = useMutation({
		mutationFn: () =>
			saveEntity(
				{
					kind,
					name: name.trim(),
					sortName: sortName.trim() || null,
					realName: entity.realName,
					urls: entity.urls,
					medium: entity.medium,
				},
				entity.id,
			),
		onSuccess: () => {
			// its name shows in any domain's data: only the queries on screen refetch
			queryClient.invalidateQueries();
			onDone(kind);
		},
	});

	return (
		<div className="credit-entity-editor">
			<input type="text" value={name} onChange={(e) => setName(e.target.value)} aria-label="Nom de l'entité" />
			{kinds && (
				<select value={kind} onChange={(e) => setKind(e.target.value as EntityKind)} aria-label="Type d'entité">
					{kinds.map((value) => (
						<option key={value} value={value}>
							{KIND_LABELS[value]}
						</option>
					))}
				</select>
			)}
			<input
				type="text"
				value={sortName}
				onChange={(e) => setSortName(e.target.value)}
				placeholder="Nom de tri"
				aria-label="Nom de tri"
			/>
			<button type="button" onClick={() => onDone(entity.kind)}>
				Annuler
			</button>
			<button
				type="button"
				className="main"
				disabled={!name.trim() || saveMutation.isPending}
				onClick={() => saveMutation.mutate()}
			>
				Enregistrer
			</button>
			<MutationError error={saveMutation.error} />
		</div>
	);
}

function CreditRow({
	path,
	label,
	roles,
	fixedKind,
	kinds,
	searchAllKinds,
	details,
	onRemove,
}: {
	path: string;
	label: string;
	roles?: Array<CreditRole>;
	fixedKind?: EntityKind;
	kinds: Array<EntityKind>;
	searchAllKinds: boolean;
	details?: CreditDetails;
	onRemove?: () => void;
}) {
	const queryClient = useQueryClient();
	const { control, register, setValue, getValues } = useFormContext();
	const [rowKind, entityId, hint] = useWatch({
		control,
		name: [`${path}.kind`, `${path}.entityId`, `${path}.hint`],
	});
	const kind: EntityKind = fixedKind ?? rowKind;
	const { data: entities = [] } = useQuery(searchAllKinds ? allEntitiesQuery() : entitiesQuery(kind));
	const createMutation = useMutation({
		mutationFn: (name: string) =>
			saveEntity({ kind, name, sortName: null, realName: null, urls: [], medium: null }),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["entities"] }),
	});
	const [editing, setEditing] = useState(false);
	// the free texts are hidden, unless one is already given
	const [detailsOpen, setDetailsOpen] = useState(() =>
		["creditedAs", ...(details?.fields ?? [])].some((field) => getValues(`${path}.${field}`)),
	);
	const entity = entities.find(({ id }) => id === entityId);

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
				{roles && (
					<select
						{...register(`${path}.role`, {
							// a new row follows its role's kind
							onChange: (e) => {
								const roleKind = roles.find(({ value }) => value === e.target.value)?.kind;
								if (!fixedKind && !entityId && roleKind) setValue(`${path}.kind`, roleKind);
							},
						})}
						aria-label={`${label} : rôle`}
					>
						{roles.map(({ value, label: roleLabel }) => (
							<option key={value} value={value}>
								{roleLabel}
							</option>
						))}
					</select>
				)}
				{!fixedKind && (
					<select
						{...register(`${path}.kind`, {
							// another kind: the entity picked is not of it
							onChange: () => {
								if (!searchAllKinds) setValue(`${path}.entityId`, "");
							},
						})}
						// searching every kind: the kind of the entity picked, else the one a new entity is created with
						disabled={searchAllKinds && Boolean(entityId)}
						aria-label={`${label} : type`}
					>
						{kinds.map((value) => (
							<option key={value} value={value}>
								{KIND_LABELS[value]}
							</option>
						))}
					</select>
				)}
				<Controller
					control={control}
					name={`${path}.entityId`}
					render={({ field: { value, onChange } }) =>
						searchAllKinds ? (
							<SearchSelect
								items={entities.map(({ id, name, realName }) => ({ id, name, otherName: realName }))}
								value={value}
								onChange={(id) => {
									onChange(id ?? "");
									const picked = entities.find((candidate) => candidate.id === id);
									if (picked) setValue(`${path}.kind`, picked.kind);
								}}
								onCreate={(name) => createMutation.mutateAsync(name)}
								createLabel={(name) => `Créer « ${name} » (${KIND_LABELS[kind].toLowerCase()})`}
								initialSearch={hint}
								emptyLabel="Aucun résultat"
								clearTitle="Effacer"
								aria-label={label}
							/>
						) : (
							<EntitySearchSelect
								kind={kind}
								value={value}
								onChange={(id) => onChange(id ?? "")}
								// a name to look for (an outside lookup's author without entity)
								initialSearch={hint}
								aria-label={label}
							/>
						)
					}
				/>
				{entity && (
					<button type="button" onClick={() => setEditing(!editing)} title="Modifier l'entité">
						<i className="fa-regular fa-pen-to-square"></i>
					</button>
				)}
				{onRemove && (
					<button type="button" onClick={onRemove} title="Supprimer">
						<i className="fa-regular fa-trash-can"></i>
					</button>
				)}
			</div>
			{detailsOpen && (
				<div className="full-fields-row">
					<input
						type="text"
						className="flex"
						{...register(`${path}.creditedAs`)}
						placeholder="Crédité·e comme"
						aria-label={`${label} crédité·e comme`}
					/>
					{details?.render(path, label)}
				</div>
			)}
			{editing && entity && (
				<EntityEditor
					// another entity picked while editing: a fresh draft, not the previous entity's values
					key={entity.id}
					entity={entity}
					kinds={fixedKind ? undefined : kinds}
					onDone={(newKind) => {
						setEditing(false);
						// the entity moved to another kind: the row follows it
						if (newKind !== kind) setValue(`${path}.kind`, newKind);
					}}
				/>
			)}
		</>
	);
}

// The credits of a work, in order: rows of { entityId, creditedAs } under `name`, plus `role` with roles, `kind`
// unless it is fixed, an optional `hint` and the details' fields.
// - `kinds`: the kinds offered, the first one for a new row without role
// - `searchAllKinds`: the picker searches every entity, the kind follows the one picked (else creates a new one)
// - `required`: an entity at least, the last row can't be removed
export default function CreditRows({
	name,
	label,
	roles,
	kind,
	kinds = DEFAULT_KINDS,
	searchAllKinds = false,
	required = false,
	error,
	details,
}: {
	name: string;
	label: string;
	roles?: Array<CreditRole>;
	kind?: EntityKind;
	kinds?: Array<EntityKind>;
	searchAllKinds?: boolean;
	required?: boolean;
	error?: string;
	details?: CreditDetails;
}) {
	const { control } = useFormContext();
	const { fields, append, remove } = useFieldArray({
		control,
		name,
		// built-in validation only: a form with a resolver checks it in its schema
		rules: required
			? { validate: (rows) => (rows as Array<{ entityId: string }>).some(({ entityId }) => entityId) }
			: undefined,
	});

	return (
		<div className="form-field full-width">
			<span>
				{label} {required && <span className="req">*</span>}
			</span>
			{fields.map((field, index) => (
				<CreditRow
					key={field.id}
					path={`${name}.${index}`}
					label={`${label} ${index + 1}`}
					roles={roles}
					fixedKind={kind}
					kinds={kinds}
					searchAllKinds={searchAllKinds}
					details={details}
					onRemove={required && fields.length === 1 ? undefined : () => remove(index)}
				/>
			))}
			{error && <span className="error">{error}</span>}
			<div>
				<button
					type="button"
					onClick={() =>
						append({
							entityId: "",
							creditedAs: "",
							...(kind ? {} : { kind: roles?.[0].kind ?? kinds[0] }),
							...(roles ? { role: roles[0].value } : {}),
							...Object.fromEntries((details?.fields ?? []).map((field) => [field, ""])),
						})
					}
				>
					<i className="fa-regular fa-plus"></i> Ajouter un crédit
				</button>
			</div>
		</div>
	);
}
