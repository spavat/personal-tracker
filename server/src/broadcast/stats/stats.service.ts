import type { StatsRequestSchema } from "@personal-tracker/shared/broadcast";
import type { z } from "zod";

import { Injectable, Logger } from "@nestjs/common";

import { getEpisodeTags, programImageUrl, sortByDuration, viewDuration, viewsOf } from "../broadcast.entity.js";
import { BroadcastRepository } from "../broadcast.repository.js";

export type StatsQuery = z.infer<typeof StatsRequestSchema>;

type Duration = { name: string; duration: number };
type ProgramDuration = Duration & { key: string };

@Injectable()
export class StatsService {
	private readonly logger = new Logger(StatsService.name);
	constructor(private readonly repo: BroadcastRepository) {}

	// Watched / listened time by program and by tag over the period (the real duration when known)
	async stats({ from, to }: StatsQuery) {
		this.logger.log("stats");
		const programs = await this.repo.findStatsRaw({ from, to });

		const byProgram: Record<string, ProgramDuration> = {};
		const byTag: Record<string, Duration & { details: Record<string, ProgramDuration> }> = {};
		let total = 0;
		let nbEpisodes = 0;
		for (const program of programs) {
			byProgram[program.id] ??= { key: program.id, name: program.shortName || program.name, duration: 0 };
			for (const { episode, view } of viewsOf(program.episodes)) {
				const duration = viewDuration(episode, view);
				nbEpisodes += 1;
				total += duration;
				byProgram[program.id].duration += duration;
				for (const tag of getEpisodeTags(program.tags, episode)) {
					byTag[tag] ??= { name: tag, duration: 0, details: {} };
					byTag[tag].duration += duration;
					byTag[tag].details[program.id] ??= { key: program.id, name: program.name, duration: 0 };
					byTag[tag].details[program.id].duration += duration;
				}
			}
		}

		const { nbDays, inProgress } = periodDays(from, to);
		return {
			summary: {
				averageByDays: Math.round(total / nbDays),
				total,
				nbPrograms: programs.length,
				nbEpisodes,
				nbDays,
				inProgress,
			},
			programs: Object.values(byProgram).toSorted(sortByDuration),
			tags: Object.values(byTag)
				.map((tag) => ({ ...tag, details: Object.values(tag.details).toSorted(sortByDuration) }))
				.toSorted(sortByDuration),
		};
	}

	// A year's wrapped: the time over the period's views, by type, root tag, month and program
	async report({ from, to }: StatsQuery) {
		this.logger.log("report");
		const programs = await this.repo.findStatsRaw({ from, to });
		const firstViews = await this.repo.findFirstViewDates(programs.map(({ id }) => id));

		const byType = new Map<string, number>();
		const byTag = new Map<string, number>();
		const byMonth = Array.from({ length: 12 }, () => 0);
		const days = new Set<string>();
		let minutes = 0;
		let episodes = 0;
		const byProgram = programs.map((program) => {
			let programMinutes = 0;
			const views = viewsOf(program.episodes);
			for (const { episode, view } of views) {
				const duration = viewDuration(episode, view);
				programMinutes += duration;
				days.add(view.date);
				byMonth[Number(view.date.slice(5, 7)) - 1] += duration;
				// "musique:news" and "musique:talk" on one view count once for "musique"
				for (const root of new Set(getEpisodeTags(program.tags, episode).map((tag) => tag.split(":")[0]))) {
					byTag.set(root, (byTag.get(root) ?? 0) + duration);
				}
			}
			minutes += programMinutes;
			episodes += views.length;
			byType.set(program.type ?? "", (byType.get(program.type ?? "") ?? 0) + programMinutes);
			return {
				id: program.id,
				name: program.shortName || program.name,
				profile: program.profile ? programImageUrl(program.id, "profile") : null,
				minutes: programMinutes,
				episodes: views.length,
				isNew: (firstViews.get(program.id) ?? from) >= from,
			};
		});

		const toShares = (times: Map<string, number>) =>
			[...times]
				.map(([name, time]) => ({ name, minutes: time, percent: Math.round((time / (minutes || 1)) * 100) }))
				.toSorted((a, b) => b.minutes - a.minutes || a.name.localeCompare(b.name));
		return {
			summary: {
				minutes,
				episodes,
				programs: programs.length,
				newPrograms: byProgram.filter(({ isNew }) => isNew).length,
				days: days.size,
			},
			typeDistribution: toShares(byType),
			tagDistribution: toShares(byTag),
			monthDistribution: byMonth.map((time, index) => ({ month: index + 1, minutes: time })),
			programs: byProgram.toSorted((a, b) => b.minutes - a.minutes || a.name.localeCompare(b.name)),
		};
	}

	// Duration per day over the last 14 days, today included
	async fortnight() {
		this.logger.log("fortnight");
		const today = Temporal.Now.plainDateISO();
		const from = today.subtract({ days: 13 });

		const dayDistribution: Record<string, number> = {};
		for (let date = from; Temporal.PlainDate.compare(date, today) <= 0; date = date.add({ days: 1 })) {
			dayDistribution[date.toString()] = 0;
		}

		const programs = await this.repo.findEpisodesInRange({ from: from.toString(), to: today.toString() });
		for (const program of programs) {
			for (const { episode, view } of viewsOf(program.episodes)) {
				if (dayDistribution[view.date] === undefined) {
					this.logger.error(`Ignoring a view of ${view.date}, out of ${from} - ${today}`);
					continue;
				}
				dayDistribution[view.date] += viewDuration(episode, view);
			}
		}

		return Object.entries(dayDistribution)
			.map(([date, duration]) => ({ date, duration }))
			.toSorted((a, b) => a.date.localeCompare(b.date));
	}
}

// Days elapsed in the period: none for a future period, up to today for the current one
function periodDays(from: string, to: string) {
	const now = Temporal.Now.plainDateISO();
	const start = Temporal.PlainDate.from(from);
	const end = Temporal.PlainDate.from(to);
	if (Temporal.PlainDate.compare(now, start) < 0) {
		return { nbDays: 0, inProgress: true };
	}
	if (Temporal.PlainDate.compare(end, now) < 0) {
		return { nbDays: Math.abs(start.until(end).days + 1), inProgress: false };
	}
	return { nbDays: Math.abs(start.until(now).days + 1), inProgress: true };
}
