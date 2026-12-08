import type { WorkOverview } from "@personal-tracker/shared/comic";

import Contributors from "./components/Contributors";
import KindBadges from "./components/KindBadges";

export function renderResultItem(item: WorkOverview, selected: boolean, clickFn: (item: WorkOverview) => void) {
	const status = getStatusIcon(item, { color: true });
	return (
		<div key={item.id} className={`result-item ${selected ? "selected" : ""}`} onClick={() => clickFn(item)}>
			<div>
				<i className="fa-solid fa-book-open"></i>
			</div>
			<div>
				{item.title} <KindBadges work={item} />
				<br />
				<Contributors work={item} />
			</div>
			<div>
				<span>{status}</span>
			</div>
		</div>
	);
}
export function linkItem(item: WorkOverview) {
	return `/comic/work/${item.id}`;
}

export function getStatusIcon(item: { status: string }, { color }: { color: boolean }) {
	const colorSuffix = color ? "-color" : "";
	let status;
	if (item.status === "complete") {
		status = <i className={`complete${colorSuffix} fa-solid fa-circle-check`}></i>;
	} else if (item.status === "abandoned") {
		status = <i className={`abandoned${colorSuffix} fa-solid fa-ban`}></i>;
	}
	return status;
}
