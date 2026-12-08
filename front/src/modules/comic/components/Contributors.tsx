import type { WorkOverview } from "@personal-tracker/shared/comic";

import { creditName } from "@personal-tracker/shared/book";

import { contributorsByRole } from "../utils";
import EntityLinks from "./EntityLinks";

const ROLE_ICONS = {
	author: null,
	writer: "fa-regular fa-file-lines",
	artist: "fa-solid fa-paintbrush",
	colorist: "fa-solid fa-palette",
};

// the names of each role, the role as an icon (none for the authors). links: each name links to its entity's page
// (not in a search result: the whole result is the link)
export default function Contributors({ work, links }: { work: Pick<WorkOverview, "contributors">; links?: boolean }) {
	return contributorsByRole(work.contributors).map(([role, credits]) => (
		<span key={role} className="contributors">
			{ROLE_ICONS[role] && <i className={ROLE_ICONS[role]}></i>}{" "}
			{links ? <EntityLinks credits={credits} /> : credits.map(creditName).join(", ")}{" "}
		</span>
	));
}
