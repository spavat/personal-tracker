import type { SpectacleDetailsResponse, SpectacleListResponse } from "@personal-tracker/shared/show";

import { Injectable, Logger } from "@nestjs/common";

import type { SaveCreativesBody, SaveSpectacleBody } from "./spectacle.entity.js";

import { NotFoundError } from "../../common/errors.js";
import { sortByMediaOrder, toSpectacleMedia } from "../media/media.entity.js";
import { toModelView } from "../models/model.entity.js";
import { toPerformanceView } from "../performances/performance.entity.js";
import { toCreativeViews } from "./spectacle.entity.js";
import { SpectaclesRepository } from "./spectacles.repository.js";

@Injectable()
export class SpectaclesService {
	private readonly logger = new Logger(SpectaclesService.name);

	constructor(private readonly repo: SpectaclesRepository) {}

	async list(): Promise<SpectacleListResponse> {
		this.logger.log("list");
		const spectacles = await this.repo.findAll();
		return spectacles;
	}

	async listGrouped(groupByYear: boolean) {
		this.logger.log("listGrouped");
		const spectacles = await this.repo.findAllWithPerformancesAndPlaces();
		if (!spectacles) {
			return {};
		}

		const tempResults: Record<string, any> = {};
		const limits = { start: 0, end: 0 };
		spectacles.forEach((spectacle) => {
			spectacle.performance?.forEach((perf) => {
				if (!perf.place || !perf.placeId) {
					return;
				}

				// Update limits
				const currentYear = parseInt((perf.date ?? "").substring(0, 4), 10);
				if (!limits.start) {
					limits.start = currentYear;
				}
				if (!limits.end) {
					limits.end = currentYear;
				}
				if (limits.start > currentYear) {
					limits.start = currentYear;
				}
				if (limits.end < currentYear) {
					limits.end = currentYear;
				}

				// Group by year
				const yearKey = groupByYear ? (perf.date ?? "").substring(0, 4) : "all";

				if (!tempResults[yearKey]) {
					tempResults[yearKey] = {
						name: yearKey,
						nbPerformances: 0,
						nbSpectacles: 0,
						spectacles: {},
					};
				}
				if (!perf.canceled) {
					tempResults[yearKey].nbPerformances++;
				}

				if (!tempResults[yearKey].spectacles[spectacle.id]) {
					tempResults[yearKey].spectacles[spectacle.id] = {
						id: spectacle.id,
						name: spectacle.name,
						nbPerformances: 0,
						places: {},
					};
				}
				if (!perf.canceled) {
					// Counted on its first performance not canceled, whatever the order
					if (tempResults[yearKey].spectacles[spectacle.id].nbPerformances === 0) {
						tempResults[yearKey].nbSpectacles++;
					}
					tempResults[yearKey].spectacles[spectacle.id].nbPerformances++;
				}

				// A renamed place is listed once per name
				const placeKey = `${perf.placeId}-${perf.placeName}`;
				if (!tempResults[yearKey].spectacles[spectacle.id].places[placeKey]) {
					tempResults[yearKey].spectacles[spectacle.id].places[placeKey] = {
						...perf.place,
						name: perf.placeName,
					};
					tempResults[yearKey].spectacles[spectacle.id].places[placeKey].performances = [];
				}
				tempResults[yearKey].spectacles[spectacle.id].places[placeKey].performances.push({
					id: perf.id,
					date: perf.date,
					canceled: perf.canceled,
				});
			});
		});

		return Object.entries(tempResults)
			.map(([keyYear, valuesYear]) => {
				return {
					id: keyYear,
					name: keyYear === "all" ? `${limits.start} - ${limits.end}` : keyYear,
					nbPerformances: valuesYear.nbPerformances,
					nbSpectacles: valuesYear.nbSpectacles,
					spectacles: Object.entries(valuesYear.spectacles)
						.map(([keySpec, valuesSpec]: [string, any]) => {
							return {
								id: keySpec,
								name: valuesSpec.name,
								nbPerformances: valuesSpec.nbPerformances,
								places: Object.entries(valuesSpec.places).map(
									([keyPlace, valuesPlace]: [string, any]) => {
										return {
											id: keyPlace,
											...valuesPlace,
										};
									},
								),
							};
						})
						.toSorted((a, b) => {
							if (a.nbPerformances === b.nbPerformances) {
								return a.places[0].performances[0].date.localeCompare(b.places[0].performances[0].date);
							}
							return b.nbPerformances - a.nbPerformances;
						}),
				};
			})
			.toSorted((a, b) => b.name.localeCompare(a.name));
	}

	async get(id: string): Promise<SpectacleDetailsResponse | null> {
		this.logger.log("get");
		const spec = await this.repo.findByIdWithDetails(id);
		if (!spec) {
			return null;
		}
		return {
			id: spec.id,
			name: spec.name,
			workId: spec.workId,
			description: spec.description,
			descriptionSource: spec.descriptionSource,
			links: spec.links,
			tracklist: spec.tracklist,
			type: spec.type,
			tags: spec.tags,
			performances: (spec.performance ?? []).map((perf) => toPerformanceView({ ...perf, spectacle: spec })),
			models: (spec.models ?? []).map(toModelView),
			media: sortByMediaOrder(spec.mediaLinks ?? []).map(toSpectacleMedia),
			creatives: toCreativeViews(spec.creatives ?? []),
		};
	}

	async save(data: SaveSpectacleBody) {
		this.logger.log("save");
		return (await this.repo.save(data)) ?? null;
	}

	async saveCreatives(spectacleId: string, { creatives }: SaveCreativesBody) {
		this.logger.log("saveCreatives");
		if (!(await this.repo.replaceCreatives(spectacleId, creatives))) {
			throw new NotFoundError("spectacle");
		}
	}
}
