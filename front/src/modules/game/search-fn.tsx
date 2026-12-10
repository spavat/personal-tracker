import { GameWithOverview } from "@personal-tracker/shared/game";

import StatusIcon from "./components/StatusIcon";
import { creditNames } from "./utils";

export function renderResultItem(item: GameWithOverview, selected: boolean, clickFn: (item: GameWithOverview) => void) {
	return (
		<div key={item.id} className={`result-item ${selected ? "selected" : ""}`} onClick={() => clickFn(item)}>
			<div>🎮</div>
			<div>
				{item.name}
				<br />
				{creditNames(item.contributors, "developer")}
			</div>
			<div>
				<StatusIcon status={item.status} color />
			</div>
		</div>
	);
}
export function linkItem(item: GameWithOverview) {
	return `/game/details/${item.id}`;
}
