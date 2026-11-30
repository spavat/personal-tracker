import type { EpisodeCredit } from "@personal-tracker/shared/broadcast";

import { Fragment } from "react";

import { EPISODE_CREDIT_LABELS } from "../forms/EpisodeForm.utils";
import CreditLinks from "./CreditLinks";

// An episode's participants: an icon, and on hover the list of their links drawn over it (nothing without any)
export default function EpisodeCreditsTooltip({ id, credits }: { id: string; credits: Array<EpisodeCredit> }) {
	if (!credits.length) return null;
	return (
		<>
			<span className="tooltip-anchor" style={{ anchorName: `--credits-${id}` }}>
				<i className="fa-solid fa-user"></i>
			</span>
			<span className="tooltip-content tooltip-cover" style={{ positionAnchor: `--credits-${id}` }}>
				<i className="fa-solid fa-user"></i>
				<span className="tooltip-cover-body">
					{credits.map((credit, index) => (
						<Fragment key={`${credit.role}-${credit.entityId}`}>
							{index > 0 && <br />}
							{EPISODE_CREDIT_LABELS[credit.role]} : <CreditLinks credits={[credit]} />
						</Fragment>
					))}
				</span>
			</span>
		</>
	);
}
