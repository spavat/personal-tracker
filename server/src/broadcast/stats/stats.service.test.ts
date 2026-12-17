import { Test } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { BroadcastRepository } from "../broadcast.repository.js";
import { StatsService } from "./stats.service.js";

describe("StatsService", () => {
	let service: StatsService;
	const repo = { findStatsRaw: vi.fn(), findEpisodesInRange: vi.fn(), findFirstViewDates: vi.fn() };

	beforeEach(async () => {
		vi.resetAllMocks();
		const ref = await Test.createTestingModule({
			providers: [StatsService, { provide: BroadcastRepository, useValue: repo }],
		}).compile();
		service = ref.get(StatsService);
	});

	it("sums the durations per program and per tag over a past period, the real duration first", async () => {
		repo.findStatsRaw.mockResolvedValue([
			{
				id: "p1",
				name: "Prog",
				shortName: "P",
				tags: ["news"],
				episodes: [
					{ duration: 60, tags: [], views: [{ date: "2020-01-02" }] },
					{ duration: 60, tags: ["special"], views: [{ date: "2020-01-03", duration: 30 }] },
				],
			},
		]);

		expect(await service.stats({ from: "2020-01-01", to: "2020-01-10" })).toEqual({
			summary: { averageByDays: 9, total: 90, nbPrograms: 1, nbEpisodes: 2, nbDays: 10, inProgress: false },
			programs: [{ key: "p1", name: "P", duration: 90 }],
			tags: [
				{ name: "news", duration: 90, details: [{ key: "p1", name: "Prog", duration: 90 }] },
				{ name: "special", duration: 30, details: [{ key: "p1", name: "Prog", duration: 30 }] },
			],
		});
	});

	it("leaves out the program tags an episode ignores, and counts a shared tag once", async () => {
		repo.findStatsRaw.mockResolvedValue([
			{
				id: "p1",
				name: "Prog",
				tags: ["news", "tech"],
				episodes: [
					{ duration: 60, tags: ["news"], views: [{ date: "2020-01-02" }] },
					{ duration: 30, tags: ["special"], ignoredTags: ["news"], views: [{ date: "2020-01-03" }] },
				],
			},
		]);

		const { tags } = await service.stats({ from: "2020-01-01", to: "2020-01-10" });

		expect(tags.map(({ name, duration }) => [name, duration])).toEqual([
			["tech", 90],
			["news", 60],
			["special", 30],
		]);
	});

	describe("report", () => {
		const period = { from: "2026-01-01", to: "2026-12-31" };

		it("sums the time by type, root tag, month and program, the new programs told by their first view", async () => {
			repo.findStatsRaw.mockResolvedValue([
				{
					id: "p1",
					name: "Culture Dub",
					type: "radio",
					tags: ["musique:news"],
					profile: "personal-tracker/broadcast/p1.profile.avif",
					episodes: [
						// "musique:news" and "musique:dub": "musique" counted once
						{ duration: 60, tags: ["musique:dub"], views: [{ date: "2026-01-05" }] },
						{ duration: 60, views: [{ date: "2026-01-05", duration: 30 }, { date: "2026-03-01" }] },
					],
				},
				{
					id: "p2",
					name: "Game of Rôles",
					shortName: "GdR",
					type: "youtube",
					tags: ["jdr"],
					episodes: [{ duration: 200, views: [{ date: "2026-03-10" }] }],
				},
			]);
			repo.findFirstViewDates.mockResolvedValue(
				new Map([
					["p1", "2024-06-01"],
					["p2", "2026-03-10"],
				]),
			);

			const report = await service.report(period);

			expect(repo.findFirstViewDates).toHaveBeenCalledWith(["p1", "p2"]);
			expect(report.summary).toEqual({ minutes: 350, episodes: 4, programs: 2, newPrograms: 1, days: 3 });
			expect(report.typeDistribution).toEqual([
				{ name: "youtube", minutes: 200, percent: 57 },
				{ name: "radio", minutes: 150, percent: 43 },
			]);
			expect(report.tagDistribution).toEqual([
				{ name: "jdr", minutes: 200, percent: 57 },
				{ name: "musique", minutes: 150, percent: 43 },
			]);
			expect(report.monthDistribution).toHaveLength(12);
			expect(report.monthDistribution.slice(0, 3)).toEqual([
				{ month: 1, minutes: 90 },
				{ month: 2, minutes: 0 },
				{ month: 3, minutes: 260 },
			]);
			expect(report.programs).toEqual([
				{ id: "p2", name: "GdR", profile: null, minutes: 200, episodes: 1, isNew: true },
				{
					id: "p1",
					name: "Culture Dub",
					profile: "/images/broadcast/p1.profile",
					minutes: 150,
					episodes: 3,
					isNew: false,
				},
			]);
		});

		it("gives an empty report for a period without view", async () => {
			repo.findStatsRaw.mockResolvedValue([]);
			repo.findFirstViewDates.mockResolvedValue(new Map());

			const report = await service.report(period);

			expect(report.summary).toEqual({ minutes: 0, episodes: 0, programs: 0, newPrograms: 0, days: 0 });
			expect(report.typeDistribution).toEqual([]);
			expect(report.programs).toEqual([]);
		});

		it("puts the programs without a type under an empty name", async () => {
			repo.findStatsRaw.mockResolvedValue([
				{ id: "p1", name: "Sans type", episodes: [{ duration: 30, views: [{ date: "2026-02-01" }] }] },
			]);
			repo.findFirstViewDates.mockResolvedValue(new Map([["p1", "2026-02-01"]]));

			const { typeDistribution } = await service.report(period);

			expect(typeDistribution).toEqual([{ name: "", minutes: 30, percent: 100 }]);
		});
	});

	it("fortnight gives 14 days ending today, the empty days at 0", async () => {
		const today = Temporal.Now.plainDateISO().toString();
		repo.findEpisodesInRange.mockResolvedValue([
			{ episodes: [{ duration: 40, views: [{ date: today, duration: 25 }] }] },
		]);

		const days = await service.fortnight();

		expect(days).toHaveLength(14);
		expect(days.at(-1)).toEqual({ date: today, duration: 25 });
		expect(days[0].duration).toBe(0);
	});
});
