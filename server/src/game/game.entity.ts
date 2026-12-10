import type { Game, GamePlay } from "@personal-tracker/shared/game";

import { randomUUID } from "node:crypto";

export function buildPlay(input: Partial<GamePlay>): GamePlay {
	return {
		...input,
		id: randomUUID(),
		created: Temporal.Now.plainDateTimeISO().toString(),
	} as GamePlay;
}

// The store ids actually filled: an empty one is no id
export function cleanStoreIds(storeIds: Game["storeIds"]): NonNullable<Game["storeIds"]> {
	return Object.fromEntries(Object.entries(storeIds ?? {}).filter(([, id]) => id));
}

// A play saved by hand is a manual play: an auto (synced) play the user edits stops being replaced by the sync
export function toManualPlay<T extends { auto?: boolean }>(play: T): T {
	return play.auto ? { ...play, auto: false } : play;
}

export function sortPlaysDesc(a: GamePlay, b: GamePlay) {
	if (b.date === a.date) {
		return (b.created ?? "").localeCompare(a.created ?? "");
	}
	return b.date.localeCompare(a.date);
}
