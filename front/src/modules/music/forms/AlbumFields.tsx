import type { EntityKind } from "@personal-tracker/shared/entity";

import { Controller, useFormContext, useWatch } from "react-hook-form";

import CreditRows from "../../../components/entities/CreditRows";
import GenreSearchSelect from "../components/GenreSearchSelect";
import { type AlbumInput, toNumberOrNull } from "./music-form.utils";

// the first one for a new row: a person or a group, until picked
const ARTIST_KINDS: Array<EntityKind> = ["unknown", "person", "group", "organization", "work"];

// The form holding the album's fields under `album`
type WithAlbum = { album: AlbumInput };

// The fields of an album, shared by its listenings: its artists are entities (picked, or created from the name typed)
export default function AlbumFields() {
	const {
		control,
		register,
		formState: { errors },
	} = useFormContext<WithAlbum>();
	const genreHint = useWatch({ control, name: "album.genreHint" });

	return (
		<div className="form-grid">
			<CreditRows
				name="album.artists"
				label="Artistes"
				kinds={ARTIST_KINDS}
				searchAllKinds
				required
				error={errors.album?.artists?.root ? "L'artiste est obligatoire" : undefined}
			/>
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
