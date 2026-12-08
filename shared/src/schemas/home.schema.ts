import * as z from "zod";

import type { BookOverview } from "./book.schema";
import type { Program } from "./broadcast.schema";
import type { WorkOverview } from "./comic.schema";
import type { Game, GameWithOverview } from "./game.schema";
import type { PerformanceView } from "./show.schema";

//
// GET LATEST
//
// Response
export const LatestListeningSchema = z.object({
	id: z.string(),
	artist: z.array(z.string()),
	album: z.string(),
	date: z.iso.date(),
});

// The cards of the home are the ones of each module: each item keeps its module's shape (not validated here, so
// that an old document does not break the whole home)
export const GetLatestResponseSchema = z.object({
	// with their plays
	game: z.array(z.custom<GameWithOverview & Pick<Game, "plays">>()),
	show: z.array(z.custom<PerformanceView>()),
	music: z.array(LatestListeningSchema),
	// the programs of the latest episodes, each with only those episodes
	broadcast: z.array(z.custom<Program>()),
	comic: z.array(z.custom<WorkOverview>()),
	book: z.array(z.custom<BookOverview>()),
});
export type GetLatestResponse = z.infer<typeof GetLatestResponseSchema>;
