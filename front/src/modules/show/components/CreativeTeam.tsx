import type { CreativeCategory, CreativeView } from "@personal-tracker/shared/show";

import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { CREATIVE_CATEGORY_LABELS } from "../constants";

// the credits (already sorted) grouped by category, in their order
function byCategory(creatives: CreativeView[]) {
	const groups = new Map<CreativeCategory, CreativeView[]>();
	for (const creative of creatives) {
		groups.set(creative.category, [...(groups.get(creative.category) ?? []), creative]);
	}
	return [...groups];
}

function CreditSection({
	title,
	creatives,
	showAll,
	onToggle,
	onEdit,
	categoryTitles = true,
}: {
	title: string;
	creatives: CreativeView[];
	showAll: boolean;
	onToggle: () => void;
	onEdit?: () => void;
	// false: a section of a single category, its title says it
	categoryTitles?: boolean;
}) {
	const hasSecondary = creatives.some((c) => !c.main);
	const shown = showAll ? creatives : creatives.filter((c) => c.main);

	return (
		<div className="base_content creative-team">
			<h3>
				{title}
				{onEdit && (
					<button type="button" title={`Modifier : ${title}`} onClick={onEdit}>
						<i className="fa-regular fa-pen-to-square"></i>
					</button>
				)}
				{hasSecondary && (
					<button type="button" className="creative-toggle" onClick={onToggle}>
						{showAll ? "Équipe principale" : "Toute l'équipe"}
					</button>
				)}
			</h3>
			{creatives.length === 0 ? (
				<p className="smalltext">Aucun crédit</p>
			) : (
				<div className="creative-groups">
					{byCategory(shown).map(([category, credits]) => (
						<div key={category}>
							{categoryTitles && <h4>{CREATIVE_CATEGORY_LABELS[category]}</h4>}
							<ul>
								{credits.map((credit) => (
									<li key={credit.id}>
										{credit.label && <span className="smalltext">{credit.label} : </span>}
										<Link to="/entities/$entityId" params={{ entityId: credit.entity.id }}>
											{credit.entity.name}
										</Link>
									</li>
								))}
							</ul>
						</div>
					))}
				</div>
			)}
		</div>
	);
}

// The creative team, then the producers apart; only the main credits until the toggle. A section with no credit
// shows only to the owner (to edit it).
export default function CreativeTeam({ creatives, onEdit }: { creatives: CreativeView[]; onEdit?: () => void }) {
	const [showAll, setShowAll] = useState(false);
	const team = creatives.filter((c) => c.category !== "production");
	const production = creatives.filter((c) => c.category === "production");
	const toggle = () => setShowAll(!showAll);

	return (
		<>
			{(team.length > 0 || onEdit) && (
				<CreditSection
					title="Équipe artistique"
					creatives={team}
					showAll={showAll}
					onToggle={toggle}
					onEdit={onEdit}
				/>
			)}
			{production.length > 0 && (
				<CreditSection
					title="Production"
					creatives={production}
					showAll={showAll}
					onToggle={toggle}
					onEdit={onEdit}
					categoryTitles={false}
				/>
			)}
		</>
	);
}
