import type { EntityCompletionList } from "@personal-tracker/shared/entity";

import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Fragment, useState } from "react";

import PageTitle from "../../../components/layout/PageTitle";
import { entityCompletionQuery } from "../api";
import CompletionRow from "../components/CompletionRow";
import { MODULE_NAME } from "../constants";

// the rows shown at once: each one searches Deezer and Wikidata
const BATCH_SIZE = 10;

const LISTS: Record<EntityCompletionList, string> = {
	unknown: "Type inconnu",
	picture: "Sans portrait",
};

/**
 * The entities to complete, a batch at a time: the kind of the `unknown` ones (prefilled with a suggestion), the
 * portrait of all, picked among the Deezer and Wikidata results or set by hand. A saved row leaves the list.
 */
export default function Complete({ list }: { list: EntityCompletionList }) {
	const { data: entities } = useSuspenseQuery(entityCompletionQuery(list));
	// passed for this visit
	const [skipped, setSkipped] = useState<Set<string>>(new Set());
	const [filter, setFilter] = useState("");
	// unknown kind: those with a portrait wait (the kind left undecided), shown on demand
	const [withPicture, setWithPicture] = useState(false);

	const wanted = filter.trim().toLowerCase();
	const withPictureCount = list === "unknown" ? entities.filter((entity) => entity.picture).length : 0;
	const remaining = entities.filter(
		(entity) =>
			!skipped.has(entity.id) &&
			(list !== "unknown" || withPicture || !entity.picture) &&
			(!wanted || entity.name.toLowerCase().includes(wanted)),
	);

	return (
		<div className="complete">
			<PageTitle title={`${MODULE_NAME} > Compléter`} />
			<div className="complete-toolbar">
				<nav className="complete-lists">
					{Object.entries(LISTS).map(([value, label]) => (
						<Link
							key={value}
							to="/entities/complete"
							search={{ list: value as EntityCompletionList }}
							className={value === list ? "active" : undefined}
						>
							{label}
						</Link>
					))}
				</nav>
				<input
					type="search"
					placeholder="Filtrer par nom…"
					aria-label="Filtrer par nom"
					value={filter}
					onChange={(e) => setFilter(e.target.value)}
				/>
				{list === "unknown" && (
					<label>
						<input
							type="checkbox"
							checked={withPicture}
							onChange={(e) => setWithPicture(e.target.checked)}
						/>{" "}
						Avec portrait ({withPictureCount})
					</label>
				)}
				<span className="smalltext">
					{remaining.length} à compléter
					{skipped.size > 0 && (
						<>
							{" "}
							· {skipped.size} passée{skipped.size > 1 ? "s" : ""}{" "}
							<button type="button" onClick={() => setSkipped(new Set())}>
								Revoir
							</button>
						</>
					)}
				</span>
			</div>

			{remaining.length === 0 ? (
				<p className="info">Rien à compléter ici.</p>
			) : (
				remaining.slice(0, BATCH_SIZE).map((entity, index) => (
					<Fragment key={entity.id}>
						{index > 0 && <hr className="completion-separator" />}
						<CompletionRow
							entity={entity}
							list={list}
							onSkip={() => setSkipped((current) => new Set(current).add(entity.id))}
						/>
					</Fragment>
				))
			)}
		</div>
	);
}
