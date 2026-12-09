import { MusicAlbum } from "@personal-tracker/shared/music";

import { getDurationString } from "../../utils";
import { albumArtists } from "./album-label";

export function renderResultItem(item: MusicAlbum, selected: boolean, clickFn: (item: MusicAlbum) => void) {
	return (
		<div key={item.id} className={`result-item ${selected ? "selected" : ""}`} onClick={() => clickFn(item)}>
			<div>
				<i className="fa-solid fa-compact-disc"></i>
			</div>
			<div>
				{albumArtists(item, ", ")}
				<br />
				{item.title}
			</div>
			<div>{getDurationString(item.duration)}</div>
		</div>
	);
}
export function linkItem() {
	return null;
}
