import { describe, expect, it, vi } from "vitest";

import type { ArtistsRepository } from "./artists/artists.repository.js";
import type { PerformancesRepository } from "./performances/performances.repository.js";
import type { PlacesRepository } from "./places/places.repository.js";
import type { SpectaclesRepository } from "./spectacles/spectacles.repository.js";

import { ShowService } from "./show.service.js";

describe("ShowService.search", () => {
	it("returns nothing for an empty search", async () => {
		const service = new ShowService(
			{} as SpectaclesRepository,
			{} as ArtistsRepository,
			{} as PlacesRepository,
			{} as PerformancesRepository,
		);
		expect(await service.search("")).toEqual([]);
	});

	it("tags and describes each result kind", async () => {
		const spectacleRepo = {
			findByName: vi.fn().mockResolvedValue([{ id: 1, name: "Tosca", performance: [{}, {}] }]),
		};
		const artistRepo = { findByName: vi.fn().mockResolvedValue([{ id: 2, name: "Callas", showRoles: [{}] }]) };
		const placeRepo = { findByName: vi.fn().mockResolvedValue([{ id: 3, name: "Bastille" }]) };

		const service = new ShowService(
			spectacleRepo as unknown as SpectaclesRepository,
			artistRepo as unknown as ArtistsRepository,
			placeRepo as unknown as PlacesRepository,
			{} as PerformancesRepository,
		);

		expect(await service.search("to")).toEqual([
			{ id: 1, name: "Tosca", performance: [{}, {}], description: "2 représentations", type: "spectacle" },
			{ id: 2, name: "Callas", showRoles: [{}], description: "1 représentations", type: "artist" },
			{ id: 3, name: "Bastille", type: "place" },
		]);
	});
});

describe("ShowService.report", () => {
	function build(performances: unknown[]) {
		const repo = { findAll: vi.fn().mockResolvedValue(performances) };
		return new ShowService(
			{} as SpectaclesRepository,
			{} as ArtistsRepository,
			{} as PlacesRepository,
			repo as unknown as PerformancesRepository,
		);
	}

	it("returns an empty report when there are no performances", async () => {
		expect(await build([]).report({ from: "2024-01-01", to: "2024-12-31" })).toEqual({
			hasData: false,
			stats: {
				spectacles: 0,
				performances: 0,
				newSpectacles: 0,
				countryDistribution: [],
				typeDistribution: [],
				tagDistribution: [],
			},
			periodList: [],
			totalList: [],
		});
	});

	it("ranks spectacles and counts new ones inside the period", async () => {
		const performances = [
			{ date: "2024-05-01", canceled: false, spectacleId: 1, spectacle: "Tosca", country: "fr" },
			{ date: "2024-06-01", canceled: false, spectacleId: 1, spectacle: "Tosca", country: "fr" },
		];

		const report = await build(performances).report({ from: "2024-01-01", to: "2024-12-31" });

		expect(report.hasData).toBe(true);
		expect(report.stats).toEqual({
			spectacles: 1,
			performances: 2,
			newSpectacles: 1,
			countryDistribution: [{ code: "fr", count: 2 }],
			typeDistribution: [{ name: "", spectacles: 1, percent: 100 }],
			tagDistribution: [],
		});
		expect(report.periodList).toEqual([
			{ id: 1, name: "Tosca", count: 2, date: "2024-05-01", posterUrl: null, isNew: true, rank: 1 },
		]);
		expect(report.totalList).toEqual([
			{
				id: 1,
				name: "Tosca",
				date: "2024-05-01",
				posterUrl: null,
				count: 2,
				added: 2,
				move: "",
				isNew: true,
				rank: 1,
			},
		]);
	});

	it("counts each spectacle of the period once per type and per tag, the canceled ones left out", async () => {
		const performance = (spectacleId: number, spectacleType: string | null, spectacleTags: string[]) => ({
			date: "2024-05-01",
			canceled: false,
			spectacleId,
			spectacle: `Show ${spectacleId}`,
			spectacleType,
			spectacleTags,
			country: "fr",
		});
		const performances = [
			// before the period: not counted
			{ ...performance(4, "opera", ["verismo"]), date: "2023-01-01" },
			performance(1, "musical", ["jukebox", "revival"]),
			performance(1, "musical", ["jukebox", "revival"]),
			performance(2, "musical", ["jukebox"]),
			performance(3, null, []),
			{ ...performance(5, "concert", ["live"]), canceled: true },
		];

		const { stats } = await build(performances).report({ from: "2024-01-01", to: "2024-12-31" });

		expect(stats.typeDistribution).toEqual([
			{ name: "musical", spectacles: 2, percent: 67 },
			{ name: "", spectacles: 1, percent: 33 },
		]);
		expect(stats.tagDistribution).toEqual([
			{ name: "jukebox", spectacles: 2, percent: 67 },
			{ name: "revival", spectacles: 1, percent: 33 },
		]);
	});

	it("takes the poster of the first performance: in the period, and ever", async () => {
		const tosca = { canceled: false, spectacleId: 1, spectacle: "Tosca", country: "fr" };
		const performances = [
			{ ...tosca, date: "2023-03-01", posterId: "first-ever" },
			{ ...tosca, date: "2024-05-01", posterId: "first-in-period" },
			{ ...tosca, date: "2024-06-01", posterId: "later" },
		];

		const report = await build(performances).report({ from: "2024-01-01", to: "2024-12-31" });

		expect(report.periodList[0].posterUrl).toBe("/images/show/first-in-period");
		expect(report.totalList[0].posterUrl).toBe("/images/show/first-ever");
	});
});
