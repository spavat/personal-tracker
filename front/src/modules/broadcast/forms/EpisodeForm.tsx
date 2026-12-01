import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useFieldArray, useFormContext, useWatch } from "react-hook-form";

import Badge from "../../../components/display/Badge";
import TagBadge from "../../../components/display/TagBadge";
import BadgeEdit from "../../../components/form/BadgeEdit";
import ImageDropZone from "../../../components/form/ImageDropZone";
import NodeLinkRows from "../../../components/links/NodeLinkRows";
import { programDetailsQuery, programsQuery } from "../api";
import { readImageFile, resolveImagePreviewSrc } from "../images";
import CreditRows from "./CreditRows";
import { EPISODE_CREDIT_ROLES, type EpisodeInputs } from "./EpisodeForm.utils";

// links: with the episode's outgoing links (the modals save them after the episode)
export default function EpisodeForm({ links = false }: { links?: boolean }) {
	const { control, register, setValue } = useFormContext<EpisodeInputs & { programId?: string }>();
	const cover = useWatch({ control, name: "episode.cover" });
	const [showParentTags, setShowParentTags] = useState(false);

	const {
		fields: fieldsTags,
		append: appendTag,
		remove: removeTag,
	} = useFieldArray({
		control: control,
		name: "episode.tags",
	});
	const {
		fields: fieldsContextTags,
		append: appendContextTag,
		remove: removeContextTag,
	} = useFieldArray({
		control: control,
		name: "episode.contextTags",
	});
	const {
		fields: fieldsIgnoredTags,
		append: appendIgnoredTag,
		remove: removeIgnoredTag,
		replace: replaceIgnoredTags,
	} = useFieldArray({
		control: control,
		name: "episode.ignoredTags",
	});

	// Tags of the selected program: the episode inherits them, unless ignored
	const programId = useWatch({ control, name: "programId" });
	const { data: programs } = useQuery(programsQuery());
	const parentTags = programs?.find((p) => p.id === programId)?.tags ?? [];
	const ignorableTags = parentTags.filter((tag) => !fieldsIgnoredTags.some((field) => field.value === tag));
	// its seasons and formats (a new program has none)
	const { data: program } = useQuery({ ...programDetailsQuery(programId ?? ""), enabled: Boolean(programId) });
	const seasons = program?.seasons ?? [];
	const formats = program?.formats ?? [];

	// Ignored tags of another program mean nothing for the new one
	const previousProgramId = useRef(programId);
	useEffect(() => {
		if (previousProgramId.current !== programId) {
			previousProgramId.current = programId;
			replaceIgnoredTags([]);
			setShowParentTags(false);
		}
	}, [programId, replaceIgnoredTags]);

	return (
		<div className="episode-form">
			{/* side by side when wide (sync page), stacked otherwise (modals) */}
			<div className="episode-form-layout">
				<div className="panel">
					<h3>Infos de l'épisode</h3>
					<div className="form-grid cols-4">
						<label className="form-field three">
							<span>
								Titre <span className="req">*</span>
							</span>
							<input {...register("episode.name", { required: true })} type="text" autoComplete="off" />
						</label>
						<label className="form-field narrow">
							<span>
								Date <span className="req">*</span>
							</span>
							<input {...register("episode.date", { required: true })} type="date" />
						</label>

						<label className="form-field narrow">
							<span>Numéro</span>
							<input
								{...register("episode.numberLabel")}
								type="text"
								autoComplete="off"
								placeholder="12, bonus, Vlog 5…"
							/>
						</label>
						{seasons.length > 0 ? (
							<label className="form-field narrow">
								<span>Saison</span>
								<select {...register("episode.seasonId")}>
									<option value="">Aucune</option>
									{seasons.map((season) => (
										<option key={season.id} value={season.id}>
											{season.label}
										</option>
									))}
								</select>
							</label>
						) : (
							<span className="form-field narrow"></span>
						)}
						{formats.length > 0 && (
							<label className="form-field narrow">
								<span>Format</span>
								<select {...register("episode.formatId")}>
									<option value="">Aucun</option>
									{formats.map((format) => (
										<option key={format.id} value={format.id}>
											{format.label}
										</option>
									))}
								</select>
							</label>
						)}

						<label className="form-field narrow">
							<span>
								Durée <span className="req">*</span>
							</span>
							<input
								{...register("episode.duration", { required: true, valueAsNumber: true })}
								type="number"
								autoComplete="off"
							/>
						</label>
						<label className="form-field narrow">
							<span>Durée réelle</span>
							<input
								{...register("episode.durationReal", { valueAsNumber: true })}
								type="number"
								autoComplete="off"
							/>
						</label>

						<label className="form-field narrow">
							<span>
								Type <span className="req">*</span>
							</span>
							<select {...register("episode.type", { required: true })}>
								<option value={"video"}>video</option>
								<option value={"podcast"}>podcast</option>
								<option value={"live"}>live</option>
								<option value={"radio"}>radio</option>
							</select>
						</label>
						<label className="form-field">
							<span>Lien</span>
							<input {...register("episode.link")} type="text" />
						</label>
						<label className="form-field narrow">
							<span>Id externe</span>
							<input
								{...register("episode.externalId", {
									setValueAs: (value) => (value == null ? value : String(value)), // coerce in string number value
								})}
								type="text"
								readOnly
							/>
						</label>
						<label className="form-field full-width">
							<span>Description</span>
							<textarea className="description" {...register("episode.description")}></textarea>
						</label>
						<div className="form-field">
							<label htmlFor="episode-cover">
								<span>Couverture</span>
							</label>
							{/* the current cover, left of the zone that replaces it (dropped, picked or pasted) */}
							<div className="cover-input">
								{cover && (
									<img
										src={resolveImagePreviewSrc(cover)}
										alt="Couverture"
										className="cover-preview"
									/>
								)}
								<ImageDropZone
									onImage={async (file) =>
										setValue("episode.cover", await readImageFile(file), { shouldDirty: true })
									}
								/>
							</div>
							<div className="full-fields-row">
								<input
									id="episode-cover"
									{...register("episode.cover")}
									type="text"
									placeholder="ou https://…"
									autoComplete="off"
									className="flex"
								/>
								{cover && (
									<button
										type="button"
										onClick={() => setValue("episode.cover", "", { shouldDirty: true })}
										title="Retirer la couverture"
									>
										<i className="fa-regular fa-trash-can"></i>
									</button>
								)}
							</div>
						</div>
						<label className="form-field comment-field">
							<span>Commentaire</span>
							<textarea className="comment" {...register("episode.comment")}></textarea>
						</label>
						<label className="form-field" style={{ display: "none" }}>
							<span>
								Date de creation <span className="req">*</span>
							</span>
							<input {...register("episode.created")} type="datetime-local" step="1" />
						</label>
					</div>
				</div>

				<div className="episode-form-side">
					<div className="panel">
						<h3>Participants</h3>
						<div className="form-grid">
							<CreditRows
								name="episode.credits"
								roles={EPISODE_CREDIT_ROLES}
								label="Invité·es, animation"
							/>
						</div>
					</div>

					{links && (
						<div className="panel">
							<h3>Liens</h3>
							<div className="form-grid">
								<NodeLinkRows name="links" />
							</div>
						</div>
					)}

					<div className="panel">
						<h3>Tags</h3>
						<div className="form-grid">
							<div className="form-field">
								<span>Tags</span>
								<div>
									{fieldsTags.map((field, index) => (
										<BadgeEdit
											key={field.id}
											icon="fa-solid fa-tag"
											color="white"
											backgroundColor="green"
											className="badge-edit"
											onClickRemove={() => removeTag(index)}
										>
											<input type="text" {...register(`episode.tags.${index}.value` as const)} />
										</BadgeEdit>
									))}
									{fieldsIgnoredTags.map((field, index) => (
										<BadgeEdit
											key={field.id}
											icon="fa-solid fa-ban"
											color="white"
											backgroundColor="red"
											className="badge-edit"
											title="Tag du programme ignoré"
											onClickRemove={() => removeIgnoredTag(index)}
										>
											{field.value}
										</BadgeEdit>
									))}
									<Badge
										icon="fa-solid fa-plus"
										name="Ajouter un tag"
										color="white"
										backgroundColor="unset"
										onClick={() => appendTag({ value: "" })}
										className="badge-add"
									></Badge>
									{ignorableTags.length > 0 && (
										<Badge
											icon="fa-solid fa-ban"
											name="Ignorer un tag parent"
											color="white"
											backgroundColor="unset"
											onClick={() => setShowParentTags((b) => !b)}
											className="badge-add"
										></Badge>
									)}
								</div>
								{showParentTags && ignorableTags.length > 0 && (
									<div>
										{ignorableTags.map((tag) => (
											<TagBadge
												key={tag}
												name={tag}
												className="badge-add"
												onClick={() => {
													appendIgnoredTag({ value: tag });
													setShowParentTags(false);
												}}
											/>
										))}
									</div>
								)}
							</div>
							<div className="form-field">
								<span>Contexte</span>
								<div>
									{fieldsContextTags.map((field, index) => (
										<BadgeEdit
											key={field.id}
											icon="fa-solid fa-tag"
											color="white"
											backgroundColor="darkgrey"
											className="badge-edit"
											onClickRemove={() => removeContextTag(index)}
										>
											<input
												type="text"
												{...register(`episode.contextTags.${index}.value` as const)}
											/>
										</BadgeEdit>
									))}
									<Badge
										icon="fa-solid fa-plus"
										name="Ajouter un tag"
										color="white"
										backgroundColor="unset"
										onClick={() => appendContextTag({ value: "" })}
										className="badge-add"
									></Badge>
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
