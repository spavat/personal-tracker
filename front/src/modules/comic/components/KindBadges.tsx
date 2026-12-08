import type { WorkOverview } from "@personal-tracker/shared/comic";

import { DEMOGRAPHIC_LABELS, KIND_LABELS } from "../utils";

// the kind, and the demographic of a manga
export default function KindBadges({ work }: { work: Pick<WorkOverview, "kind" | "demographic"> }) {
	return (
		<>
			<span className={`badge kind-${work.kind}`}>{KIND_LABELS[work.kind]}</span>
			{work.demographic && <span className="badge demographic">{DEMOGRAPHIC_LABELS[work.demographic]}</span>}
		</>
	);
}
