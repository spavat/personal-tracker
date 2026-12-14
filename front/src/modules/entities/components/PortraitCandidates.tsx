import type { ExternalIds } from "@personal-tracker/shared/common";

import { type PictureSource, PictureSourceSchema, type PictureSuggestion } from "@personal-tracker/shared/entity";
import { useQueries } from "@tanstack/react-query";
import { useState } from "react";

import { pictureSuggestionsQuery } from "../api";
import { EXTERNAL_SOURCES } from "../constants";
import ManualPictureTile from "./ManualPictureTile";

type Candidate = PictureSuggestion & { source: PictureSource };

const SOURCES = PictureSourceSchema.options;

type PortraitCandidatesProps = {
	// the name searched
	name: string;
	// the server's URL (unchanged), an image URL or a data URI (new), empty (none)
	picture: string;
	onPictureChange: (picture: string) => void;
	externalIds: ExternalIds;
	onExternalIdsChange: (externalIds: ExternalIds) => void;
	// no portrait to be found: offered while there is no portrait
	noPicture: boolean;
	onNoPictureChange: (noPicture: boolean) => void;
	// searched on load; the others when their button is clicked
	initialSources?: PictureSource[];
	// true while an image is being cropped: the form waits for it
	onCroppingChange: (cropping: boolean) => void;
};

/**
 * An entity's portrait, picked among the pictures found in each source for its name, or set by hand. Picking a
 * candidate also sets the entity's id in that source.
 */
export default function PortraitCandidates({
	name,
	picture,
	onPictureChange,
	externalIds,
	onExternalIdsChange,
	noPicture,
	onNoPictureChange,
	initialSources = [],
	onCroppingChange,
}: PortraitCandidatesProps) {
	const wanted = name.trim();
	// the name each source was searched for: a name edited since then (the form) is only searched again on demand,
	// not at each keystroke (Wikidata refuses frequent calls)
	const [searched, setSearched] = useState<Partial<Record<PictureSource, string>>>(() =>
		wanted ? Object.fromEntries(initialSources.map((source) => [source, wanted])) : {},
	);
	// the one set by hand (the current portrait at first), kept while a candidate is picked
	const [manual, setManual] = useState(picture);

	const results = useQueries({
		queries: SOURCES.map((source) => ({
			...pictureSuggestionsQuery(source, searched[source] ?? ""),
			enabled: searched[source] !== undefined,
		})),
	});

	const candidates: Candidate[] = SOURCES.flatMap((source, index) =>
		(results[index]?.data ?? []).map((suggestion) => ({ ...suggestion, source })),
	);

	// picked: its picture becomes the portrait and its id the entity's in that source; picked again: unpicked
	function toggle(candidate: Candidate) {
		if (externalIds[candidate.source] === candidate.id) {
			const { [candidate.source]: _, ...others } = externalIds;
			onExternalIdsChange(others);
			if (picture === candidate.picture) {
				onPictureChange(manual);
			}
		} else {
			onExternalIdsChange({ ...externalIds, [candidate.source]: candidate.id });
			onPictureChange(candidate.picture);
		}
	}

	return (
		<div className="completion-candidates">
			<div className="completion-sources">
				{SOURCES.map((source, index) => {
					const result = results[index]!;
					const current = searched[source] === wanted;
					const label = (
						<>
							<i className={EXTERNAL_SOURCES[source].icon}></i> {EXTERNAL_SOURCES[source].label}
						</>
					);
					if (current && result.isFetching) {
						return (
							<button key={source} type="button" disabled>
								{label} <i className="fa-solid fa-spinner fa-spin"></i>
							</button>
						);
					}
					if (current && result.isError) {
						return (
							<span key={source} className="completion-source-error">
								<button type="button" onClick={() => result.refetch()} title="Réessayer">
									{label} <i className="fa-solid fa-rotate-right"></i>
								</button>
								<span className="error">{result.error.message}</span>
							</span>
						);
					}
					if (current && result.isSuccess) {
						return (
							<button key={source} type="button" disabled title="Déjà cherché">
								{label} ({result.data.length})
							</button>
						);
					}
					return (
						<button
							key={source}
							type="button"
							disabled={!wanted}
							onClick={() => setSearched((all) => ({ ...all, [source]: wanted }))}
							title={`Chercher « ${wanted} » sur ${EXTERNAL_SOURCES[source].label}`}
						>
							{label}
						</button>
					);
				})}
				{!picture && (
					<label className="form-field checkbox">
						<input
							type="checkbox"
							checked={noPicture}
							onChange={(e) => onNoPictureChange(e.target.checked)}
						/>
						Pas d'image connue
					</label>
				)}
			</div>
			{candidates.map((candidate) => (
				<button
					key={`${candidate.source}-${candidate.id}`}
					type="button"
					className={`candidate ${externalIds[candidate.source] === candidate.id ? "picked" : ""}`}
					onClick={() => toggle(candidate)}
					title={externalIds[candidate.source] === candidate.id ? "Retirer" : "Choisir"}
				>
					<img src={candidate.thumbnail} alt={candidate.name} loading="lazy" />
					<span className="candidate-name">
						<i className={EXTERNAL_SOURCES[candidate.source].icon}></i> {candidate.name}
					</span>
					{candidate.detail && <span className="smalltext">{candidate.detail}</span>}
					<a
						href={candidate.link}
						target="_blank"
						rel="noreferrer"
						className="smalltext"
						onClick={(e) => e.stopPropagation()}
					>
						Voir <i className="fa-solid fa-arrow-up-right-from-square"></i>
					</a>
				</button>
			))}
			{/* the portrait set by hand, as one more candidate */}
			<ManualPictureTile
				value={manual}
				picked={picture !== "" && picture === manual}
				onPick={() => onPictureChange(manual)}
				onChange={(value) => {
					setManual(value);
					onPictureChange(value);
				}}
				onCroppingChange={onCroppingChange}
			/>
		</div>
	);
}
