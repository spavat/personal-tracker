import type { ExternalIds } from "@personal-tracker/shared/common";
import type {
	EntityCompletionItem,
	EntityCompletionList,
	EntityKind,
	EntityWorkMedium,
} from "@personal-tracker/shared/entity";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { saveEntity } from "../../../components/entities/entity-api";
import { KIND_LABELS } from "../../../components/entities/entity-kinds";
import MutationError from "../../../components/status/MutationError";
import { entityCompletionQuery } from "../api";
import { MEDIUM_LABELS } from "../constants";
import KIND_SUGGESTIONS from "../kind-suggestions.json";
import PortraitCandidates from "./PortraitCandidates";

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
	const [externalIds, setExternalIds] = useState<ExternalIds>(entity.externalIds);
	const [noPicture, setNoPicture] = useState(entity.noPicture);
	const [isCropping, setIsCropping] = useState(false);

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
					noPicture,
					urls: entity.urls,
					externalIds,
				},
				entity.id,
			),
		onSuccess: (saved) => {
			// without refetching the list: the entity leaves it once complete, otherwise it is updated (an unknown kind
			// with a portrait now waits behind "Avec portrait")
			const stillListed =
				list === "unknown"
					? saved.kind === "unknown"
					: saved.kind !== "unknown" && !saved.picture && !saved.noPicture;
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
		noPicture === entity.noPicture &&
		JSON.stringify(externalIds) === JSON.stringify(entity.externalIds);

	return (
		<div className="form panel completion-row">
			<div className="panel">
				<h3>
					<Link to="/entities/$entityId" params={{ entityId: entity.id }} target="_blank">
						{entity.name}
					</Link>
				</h3>
				<div className="completion-head">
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

				{/* Deezer for every row; the other sources on demand */}
				<PortraitCandidates
					name={entity.name}
					picture={picture}
					onPictureChange={setPicture}
					externalIds={externalIds}
					onExternalIdsChange={setExternalIds}
					noPicture={noPicture}
					onNoPictureChange={setNoPicture}
					initialSources={["deezer"]}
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
