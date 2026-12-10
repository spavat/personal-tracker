import type { GameStatus } from "@personal-tracker/shared/game";

import { STATUS_LABELS } from "../utils";

// the icon of a status worth showing in a list: in progress (or none) shows nothing
export default function StatusIcon({ status, color = false }: { status: GameStatus | null; color?: boolean }) {
	const suffix = color ? "-color" : "";
	switch (status) {
		case "complete":
			return <i className={`complete${suffix} fa-solid fa-circle-check`} title={STATUS_LABELS.complete}></i>;
		case "abandoned":
			return <i className={`abandoned${suffix} fa-solid fa-ban`} title={STATUS_LABELS.abandoned}></i>;
		case "paused":
			return <i className="paused fa-solid fa-circle-pause" title={STATUS_LABELS.paused}></i>;
		default:
			return null;
	}
}
