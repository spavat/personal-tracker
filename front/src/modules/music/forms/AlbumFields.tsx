import type { EntityKind } from "@personal-tracker/shared/entity";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Controller, useFieldArray, useFormContext, useWatch } from "react-hook-form";

import { saveEntity } from "../../../components/entities/entity-api";
import SearchSelect from "../../../components/form/SearchSelect";
import { KIND_LABELS } from "../../entities/constants";
import { artistsQuery } from "../api";
import GenreSearchSelect from "../components/GenreSearchSelect";
import { type AlbumInput, EMPTY_ARTIST, toNumberOrNull } from "./music-form.utils";

const KINDS = Object.entries(KIND_LABELS) as Array<[EntityKind, string]>;

// The form holding the album's fields under `album`
type WithAlbum = { album: AlbumInput };

function ArtistRow({ index, onRemove, onAdd }: { index: number; onRemove?: () => void; onAdd?: () => void }) {
	const queryClient = useQueryClient();
	const { control, register, setValue } = useFormContext<WithAlbum>();
	const [entityId, kind, hint] = useWatch({
		control,
		name: [`album.artists.${index}.entityId`, `album.artists.${index}.kind`, `album.artists.${index}.hint`],
	});
	const { data: entities = [] } = useQuery(artistsQuery());

	const createMutation = useMutation({
		mutationFn: (name: string) =>
			saveEntity({ kind, name, sortName: null, realName: null, urls: [], medium: null }),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["entities"] }),
	});

	return (
		<div className="full-fields-row artist-row">
			{/* the kind of the entity picked, or the one a new entity is created with */}
			<select
				{...register(`album.artists.${index}.kind`)}
				disabled={Boolean(entityId)}
				aria-label={`Artiste ${index + 1} : type`}
			>
				{KINDS.map(([value, label]) => (
					<option key={value} value={value}>
						{label}
					</option>
				))}
			</select>
			<Controller
				control={control}
				name={`album.artists.${index}.entityId`}
				render={({ field: { value, onChange } }) => (
					<SearchSelect
						items={entities.map(({ id, name, realName }) => ({ id, name, otherName: realName }))}
						value={value}
						onChange={(id) => {
							onChange(id ?? "");
							const picked = entities.find((entity) => entity.id === id);
							if (picked) setValue(`album.artists.${index}.kind`, picked.kind);
						}}
						onCreate={(name) => createMutation.mutateAsync(name)}
						createLabel={(name) => `Créer « ${name} » (${KIND_LABELS[kind].toLowerCase()})`}
						initialSearch={hint}
						emptyLabel="Aucun résultat"
						clearTitle="Effacer"
						aria-label={`Artiste ${index + 1}`}
					/>
				)}
			/>
			<input
				type="text"
				{...register(`album.artists.${index}.creditedAs`)}
				className="credited-as"
				placeholder="Crédité·e comme"
				aria-label={`Artiste ${index + 1} crédité·e comme`}
			/>
			{onRemove && (
				<button type="button" onClick={onRemove} title="Supprimer">
					<i className="fa-regular fa-trash-can"></i>
				</button>
			)}
			{onAdd && (
				<button type="button" onClick={onAdd} title="Ajouter un artiste">
					<i className="fa-regular fa-plus"></i>
				</button>
			)}
		</div>
	);
}

// The fields of an album, shared by its listenings: its artists are entities (picked, or created from the name typed)
export default function AlbumFields() {
	const {
		control,
		register,
		formState: { errors },
	} = useFormContext<WithAlbum>();
	const { fields, append, remove } = useFieldArray({
		control,
		name: "album.artists",
		rules: { validate: (artists) => artists.some(({ entityId }) => entityId) || "L'artiste est obligatoire" },
	});
	const genreHint = useWatch({ control, name: "album.genreHint" });

	return (
		<div className="form-grid">
			<div className="form-field full-width">
				<span>
					Artistes <span className="req">*</span>
				</span>
				{fields.map((field, index) => (
					<ArtistRow
						key={field.id}
						index={index}
						onRemove={fields.length > 1 ? () => remove(index) : undefined}
						onAdd={index === fields.length - 1 ? () => append(EMPTY_ARTIST) : undefined}
					/>
				))}
				{errors.album?.artists?.root && <span className="error">{errors.album.artists.root.message}</span>}
			</div>
			<label className="form-field">
				<span>
					Titre <span className="req">*</span>
				</span>
				<input {...register("album.title", { required: true })} type="text" autoComplete="off" />
				{errors.album?.title && <span className="error">Le titre est obligatoire</span>}
			</label>
			<label className="form-field">
				<span>
					Durée de l'album (min) <span className="req">*</span>
				</span>
				<input
					{...register("album.duration", { setValueAs: toNumberOrNull, required: true, min: 1 })}
					type="number"
					autoComplete="off"
				/>
				{errors.album?.duration && <span className="error">La durée est obligatoire</span>}
			</label>
			<label className="form-field">
				<span>Date (ou année) de sortie</span>
				<input
					{...register("album.releaseDate", { pattern: /^\d{4}(-\d{2}-\d{2})?$/ })}
					type="text"
					autoComplete="off"
					placeholder="AAAA ou AAAA-MM-JJ"
				/>
				{errors.album?.releaseDate && <span className="error">Format : AAAA ou AAAA-MM-JJ</span>}
			</label>
			<div className="form-field">
				<span>
					Genre <span className="req">*</span>
				</span>
				<Controller
					control={control}
					name="album.genreId"
					rules={{ required: true }}
					render={({ field: { value, onChange } }) => (
						<GenreSearchSelect
							value={value}
							onChange={onChange}
							initialSearch={genreHint}
							aria-label="Genre"
						/>
					)}
				/>
				{errors.album?.genreId && <span className="error">Le genre est obligatoire</span>}
			</div>
			<label className="form-field checkbox">
				<input {...register("album.compilation")} type="checkbox" />
				<span>Compilation</span>
			</label>
		</div>
	);
}
