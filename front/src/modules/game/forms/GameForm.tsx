import { GameStatusSchema } from "@personal-tracker/shared/game";
import { useQuery } from "@tanstack/react-query";
import { useFieldArray, useFormContext, useWatch } from "react-hook-form";

import Badge from "../../../components/display/Badge";
import CreditRows from "../../../components/entities/CreditRows";
import BadgeEdit from "../../../components/form/BadgeEdit";
import { API_BASE_URL } from "../../../config";
import { gameTaxonomyQuery } from "../api";
import { STATUS_LABELS } from "../utils";
import { GAME_CREDIT_ROLES, STORE_ID_LABELS, type GameInputs } from "./GameForm.utils";

// a URL (Steam, GOG…) is stored by the server, which hands back its own /images/game/… URL
const PICTURE_FIELDS = [
	{ field: "capsule", label: "Petite bannière" },
	{ field: "header", label: "Image titre" },
] as const;

export default function GameForm() {
	const {
		control,
		register,
		formState: { errors },
	} = useFormContext<GameInputs>();
	const [capsule, header, genre = ""] = useWatch({ control, name: ["game.capsule", "game.header", "game.genre"] });
	const subgenres = useFieldArray({ control, name: "game.subgenres" });
	// the values already used, suggested by the inputs: the subgenres of the genre typed
	const { data: taxonomy } = useQuery(gameTaxonomyQuery());
	const hasGenre = genre.trim() !== "";
	const knownSubgenres = taxonomy?.genres.find((known) => known.genre === genre.trim())?.subgenres ?? [];
	const {
		fields: fieldsStoreIds,
		append: appendStoreId,
		remove: removeStoreId,
	} = useFieldArray({
		control: control,
		name: "game.storeIds",
	});

	return (
		<>
			<div className="panel">
				<h3>Général</h3>
				<div className="form-grid">
					<label className="form-field full-width">
						<span>Nom</span>
						<input {...register("game.name", { required: true })} type="text" autoComplete="off" />
						{errors.game?.name && <span className="error">Le nom est obligatoire</span>}
					</label>
					<label className="form-field">
						<span>Statut</span>
						<select {...register("game.status")}>
							<option value=""></option>
							{GameStatusSchema.options.map((status) => (
								<option key={status} value={status}>
									{STATUS_LABELS[status]}
								</option>
							))}
						</select>
					</label>

					<CreditRows name="game.contributors" label="Crédits" roles={GAME_CREDIT_ROLES} />
				</div>
			</div>

			<div className="panel">
				<h3>Classification</h3>
				<div className="form-grid">
					<label className="form-field">
						<span>Genre</span>
						<input {...register("game.genre")} type="text" list="game-genres" autoComplete="off" />
						<datalist id="game-genres">
							{taxonomy?.genres.map((known) => (
								<option key={known.genre} value={known.genre} />
							))}
						</datalist>
					</label>
					<div className="form-field full-width">
						<span>Sous-genres</span>
						<div>
							{subgenres.fields.map((field, index) => (
								<BadgeEdit
									key={field.id}
									icon="fa-solid fa-shapes"
									color="white"
									backgroundColor="steelblue"
									className="badge-edit"
									onClickRemove={() => subgenres.remove(index)}
								>
									<input
										type="text"
										list="game-subgenres"
										aria-label={`Sous-genre ${index + 1}`}
										autoComplete="off"
										{...register(`game.subgenres.${index}.value` as const)}
									/>
								</BadgeEdit>
							))}
							{hasGenre ? (
								<Badge
									icon="fa-solid fa-plus"
									name="Ajouter un sous-genre"
									color="white"
									backgroundColor="unset"
									onClick={() => subgenres.append({ value: "" })}
									className="badge-add"
								/>
							) : (
								<span className="hint">
									{subgenres.fields.length
										? "Sans genre, les sous-genres ne seront pas enregistrés"
										: "Choisir un genre pour ajouter des sous-genres"}
								</span>
							)}
						</div>
						<datalist id="game-subgenres">
							{knownSubgenres.map((subgenre) => (
								<option key={subgenre} value={subgenre} />
							))}
						</datalist>
					</div>
				</div>
			</div>

			<div className="panel">
				<h3>Images</h3>
				<div className="form-grid">
					{PICTURE_FIELDS.map(({ field, label }) => {
						const value = field === "capsule" ? capsule : header;
						return (
							<div key={field} className="form-field">
								<label htmlFor={`game-${field}`}>
									<span>{label}</span>
								</label>
								<input
									id={`game-${field}`}
									{...register(`game.${field}`)}
									type="text"
									placeholder="https://…"
									autoComplete="off"
								/>
								{value && (
									<img
										src={value.startsWith("/") ? `${API_BASE_URL}${value}` : value}
										alt={label}
										className={`image-preview game-${field}`}
									/>
								)}
							</div>
						);
					})}
				</div>
			</div>

			<div className="panel">
				<h3>Magasins</h3>
				<div>
					{fieldsStoreIds.map((field, index) => (
						<div key={field.id} className="full-fields-row">
							<select {...register(`game.storeIds.${index}.key` as const)}>
								{Object.entries(STORE_ID_LABELS).map(([key, label]) => (
									<option key={key} value={key}>
										{label}
									</option>
								))}
							</select>
							<input
								type="text"
								{...register(`game.storeIds.${index}.value` as const)}
								autoComplete="off"
								className="flex"
							/>
							<button type="button" onClick={() => removeStoreId(index)} title="Supprimer">
								<i className="fa-regular fa-trash-can"></i>
							</button>
						</div>
					))}
					<button type="button" onClick={() => appendStoreId({ key: "steam", value: "" })}>
						<i className="fa-regular fa-plus"></i> Ajouter un magasin
					</button>
				</div>
			</div>
		</>
	);
}
