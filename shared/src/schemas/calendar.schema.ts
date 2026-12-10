import * as z from "zod";

import { ComicKindSchema, ReadingSchema } from "./comic.schema";
import { PeriodQSSchema } from "./common.schema";

//
// GET MONTHLY CALENDAR
//
// Object
export const MonthlyCalendarItemSchema = z.object({
	date: z.iso.date(),
	music: z
		.object({
			duration: z.number(),
		})
		.optional(),
	broadcast: z
		.object({
			duration: z.number(),
			episodes: z.number(),
			programs: z.number(),
		})
		.optional(),
	book: z
		.object({
			books: z.number(),
			chapters: z.number(),
		})
		.optional(),
	// the readings of each unit
	comic: z
		.object({
			works: z.number(),
			volumes: z.number(),
			chapters: z.number(),
			issues: z.number(),
			episodes: z.number(),
		})
		.optional(),
	game: z
		.object({
			games: z.number(),
			duration: z.number(),
		})
		.optional(),
	show: z
		.array(
			z.object({
				name: z.string(),
			}),
		)
		.optional(),
});
// Request
export const GetMonthlyCalendarRequestSchema = z.object({
	period: z.string(),
});
export const GetPeriodCalendarRequestSchema = PeriodQSSchema;
// Response
export const GetMonthlyCalendarResponseSchema = z.array(MonthlyCalendarItemSchema);
export type GetMonthlyCalendarResponse = z.infer<typeof GetMonthlyCalendarResponseSchema>;

//
// GET DAILY CALENDAR
//
// Object
export const DailyMusicSchema = z.object({
	id: z.uuid(),
	artist: z.array(z.string()),
	album: z.string(),
	duration: z.number(),
	contextTags: z.array(z.string()).optional(),
	created: z.iso.datetime({ local: true }).optional(),
});
export const DailyBroadcastSchema = z.object({
	programId: z.uuid(),
	programName: z.string(),
	episodeId: z.uuid(),
	viewId: z.uuid(),
	episodeName: z.string(),
	duration: z.number(),
	durationReal: z.number().optional(),
	contextTags: z.array(z.string()).optional(),
	created: z.iso.datetime({ local: true }).optional(),
	comment: z.string().optional(),
});
export const DialyBookReadingSchema = z.object({
	id: z.uuid(),
	name: z.string(),
	contextTags: z.array(z.string()).optional(),
});
export const DailyBookSchema = z.object({
	id: z.uuid(),
	name: z.string(),
	readings: z.array(DialyBookReadingSchema),
});
export const DailyComicSchema = z.object({
	id: z.uuid(),
	name: z.string(),
	kind: ComicKindSchema,
	readings: z.array(ReadingSchema.pick({ id: true, number: true, unit: true, created: true })),
});
export const DailyGameSchema = z.object({
	id: z.uuid(),
	name: z.string(),
	developer: z.string().nullable(),
	plays: z.array(
		z.object({
			id: z.uuid(),
			duration: z.number(),
		}),
	),
});
export const DailyShowSchema = z.object({
	id: z.uuid(),
	name: z.string(),
	time: z.string(),
	place: z.string(),
});
export const DailyItemSchema = z.object({
	music: z.array(DailyMusicSchema).optional(),
	broadcast: z.array(DailyBroadcastSchema).optional(),
	book: z.array(DailyBookSchema).optional(),
	comic: z.array(DailyComicSchema).optional(),
	game: z.array(DailyGameSchema).optional(),
	show: z.array(DailyShowSchema).optional(),
});
// Request
export const GetDailyCalendarRequestSchema = z.object({
	date: z.iso.date(),
});
// Response
export const GetDailyCalendarResponseSchema = DailyItemSchema;
export type GetDailyCalendarResponse = z.infer<typeof GetDailyCalendarResponseSchema>;
