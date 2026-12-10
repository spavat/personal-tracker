import type { ExternalIds } from "@personal-tracker/shared/common";
import type {
	EntityCompletionItem,
	EntityCompletionList,
	EntityKind,
	EntityWorkMedium,
} from "@personal-tracker/shared/entity";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { saveEntity } from "../../../components/entities/entity-api";
import { KIND_LABELS } from "../../../components/entities/entity-kinds";
import MutationError from "../../../components/status/MutationError";
import { deezerSuggestionsQuery, entityCompletionQuery, wikidataSuggestionsQuery } from "../api";
import { MEDIUM_LABELS } from "../constants";
import KIND_SUGGESTIONS from "../kind-suggestions.json";
import ManualPictureTile from "./ManualPictureTile";

type Source = "deezer" | "wikidata";
type Candidate = { source: Source; id: string; name: string; detail: string | null; picture: string; link: string };

// classified once from the music artists' names (see .scratch/entity-completion/spec.md): a kind, or a work and its
// medium; a name missing has no suggestion
const kindSuggestions = KIND_SUGGESTIONS as unknown as Record<string, EntityKind | ["work", EntityWorkMedium]>;

function suggestedKind(entity: EntityCompletionItem): { kind: EntityKind; medium: EntityWorkMedium | "" } {
	const suggestion = entity.kind === "unknown" ? kindSuggestions[entity.name] : undefined;
	if (Array.isArray(suggestion)) {
		return { kind: "work", medium: suggestion[1] };
	}
	return { kind: suggestion ?? entity.kind, medium: entity.medium ?? "" };
}

const SOURCE_ICONS: Record<Source, string> = { deezer: "fa-brands fa-deezer", wikidata: "fa-solid fa-book-atlas" };

const fansFormat = new Intl.NumberFormat("fr", { notation: "compact" });
// Deezer resizes on demand: a smaller thumbnail than the 1000px saved
const thumbnail = ({ source, picture }: Candidate) =>
	source === "deezer" ? picture.replace("/1000x1000-", "/250x250-") : picture.replace("width=500", "width=250");

/** One entity to complete: its kind, and its portrait picked among the suggestions or set by hand. */
export default function CompletionRow({
	entity,
	list,
	onSkip,
}: {
	entity: EntityCompletionItem;
	list: EntityCompletionList;
	onSkip: () => void;
}) {
	const queryClient = useQueryClient();
	const suggested = suggestedKind(entity);
	const [kind, setKind] = useState(suggested.kind);
	const [medium, setMedium] = useState(suggested.medium);
	// the portrait saved: the server's URL (unchanged), an image URL or a data URI (new), empty (none)
	const [picture, setPicture] = useState(entity.picture ?? "");
	// the one set by hand (the current portrait at first), kept while a suggestion is picked
	const [manual, setManual] = useState(entity.picture ?? "");
	const [externalIds, setExternalIds] = useState<ExternalIds>(entity.externalIds);
	const [isCropping, setIsCropping] = useState(false);
	// Deezer for every row; Wikidata on demand (its search refuses frequent calls)
	const deezer = useQuery(deezerSuggestionsQuery(entity.id));
	const [wikidataAsked, setWikidataAsked] = useState(false);
	const wikidata = useQuery({ ...wikidataSuggestionsQuery(entity.id), enabled: wikidataAsked });

	const candidates: Candidate[] = [
		...(deezer.data ?? []).map((artist) => ({
			source: "deezer" as const,
			id: artist.id,
			name: artist.name,
			detail: `${fansFormat.format(artist.fans)} fans`,
			picture: artist.picture,
			link: artist.link,
		})),
		...(wikidata.data ?? []).map((item) => ({
			source: "wikidata" as const,
			id: item.id,
			name: item.name,
			detail: item.description,
			picture: item.picture,
			link: item.link,
		})),
	];

	// picked: its picture becomes the portrait and its id the entity's in that source; picked again: unpicked
	function toggle(candidate: Candidate) {
		if (externalIds[candidate.source] === candidate.id) {
			setExternalIds(({ [candidate.source]: _, ...others }) => others);
			if (picture === candidate.picture) {
				setPicture(manual);
			}
		} else {
			setExternalIds((current) => ({ ...current, [candidate.source]: candidate.id }));
			setPicture(candidate.picture);
		}
	}

	const saveMutation = useMutation({
		mutationFn: () =>
			saveEntity(
				{
					kind,
					medium: kind === "work" ? medium || null : null,
					name: entity.name,
					sortName: entity.sortName,
					realName: entity.realName,
					picture: picture.trim() || null,
					urls: entity.urls,
					externalIds,
				},
				entity.id,
			),
		onSuccess: (saved) => {
			// without refetching the list: the entity leaves it once complete, otherwise it is updated (an unknown kind
			// with a portrait now waits behind "Avec portrait")
			const stillListed =
				list === "unknown" ? saved.kind === "unknown" : saved.kind !== "unknown" && !saved.picture;
			queryClient.setQueryData(entityCompletionQuery(list).queryKey, (current) =>
				stillListed
					? current?.map((item) => (item.id === entity.id ? { ...saved, externalIds } : item))
					: current?.filter(({ id }) => id !== entity.id),
			);
			// the name and the portrait show in every module crediting the entity: refetched when shown next
			for (const queryKey of [["entities"], ["shows"], ["reading"], ["programs"], ["program"]]) {
				queryClient.invalidateQueries({ queryKey, refetchType: "none" });
			}
		},
	});

	const unchanged =
		kind === entity.kind &&
		medium === (entity.medium ?? "") &&
		picture === (entity.picture ?? "") &&
		JSON.stringify(externalIds) === JSON.stringify(entity.externalIds);

	return (
		<div className="form panel completion-row">
			<div className="completion-head">
				<h3>
					<Link to="/entities/$entityId" params={{ entityId: entity.id }} target="_blank">
						{entity.name}
					</Link>
				</h3>
				<label className="form-field">
					{/* the hint on the label line: the selects of the row stay aligned */}
					<span>
						Type
						{entity.kind === "unknown" && kind === suggested.kind && kind !== "unknown" && (
							<span className="smalltext"> · suggéré</span>
						)}
					</span>
					<select value={kind} onChange={(e) => setKind(e.target.value as EntityKind)}>
						{Object.entries(KIND_LABELS).map(([value, label]) => (
							<option key={value} value={value}>
								{label}
							</option>
						))}
					</select>
				</label>
				{kind === "work" && (
					<label className="form-field">
						<span>Support</span>
						<select value={medium} onChange={(e) => setMedium(e.target.value as EntityWorkMedium | "")}>
							<option value="">—</option>
							{Object.entries(MEDIUM_LABELS).map(([value, label]) => (
								<option key={value} value={value}>
									{label}
								</option>
							))}
						</select>
					</label>
				)}
			</div>

			<div className="completion-candidates">
				<div className="completion-sources">
					{deezer.isPending && <span className="smalltext">Recherche sur Deezer…</span>}
					{deezer.isError && <span className="error">{deezer.error.message}</span>}
					{deezer.isSuccess && deezer.data.length === 0 && <span className="smalltext">Rien sur Deezer</span>}
					{!wikidataAsked ? (
						<button type="button" onClick={() => setWikidataAsked(true)}>
							<i className={SOURCE_ICONS.wikidata}></i> Chercher sur Wikidata
						</button>
					) : wikidata.isFetching ? (
						<span className="smalltext">Recherche sur Wikidata…</span>
					) : wikidata.isError ? (
						<>
							<span className="error">{wikidata.error.message}</span>
							<button type="button" onClick={() => wikidata.refetch()}>
								Réessayer
							</button>
						</>
					) : (
						wikidata.data?.length === 0 && <span className="smalltext">Rien sur Wikidata</span>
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
						<img src={thumbnail(candidate)} alt={candidate.name} loading="lazy" />
						<span className="candidate-name">
							<i className={SOURCE_ICONS[candidate.source]}></i> {candidate.name}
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
				{/* the portrait set by hand, as one more suggestion */}
				<ManualPictureTile
					value={manual}
					picked={picture !== "" && picture === manual}
					onPick={() => setPicture(manual)}
					onChange={(value) => {
						setManual(value);
						setPicture(value);
					}}
					onCroppingChange={setIsCropping}
				/>
			</div>

			<div className="form-footer">
				<MutationError error={saveMutation.error} />
				<button type="button" onClick={onSkip}>
					Passer
				</button>
				<button
					type="button"
					className="main"
					disabled={saveMutation.isPending || isCropping || unchanged}
					onClick={() => saveMutation.mutate()}
				>
					Enregistrer
				</button>
			</div>
		</div>
	);
}
