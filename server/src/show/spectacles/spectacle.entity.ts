import type {
	CreativeView,
	SaveCreativesBodyRequest,
	SaveSpectacleBodyRequestSchema,
} from "@personal-tracker/shared/show";
import type { z } from "zod";

import { CreativeCategorySchema } from "@personal-tracker/shared/show";

// the body, with the id of the path on an update (none: created)
export type SaveSpectacleBody = z.infer<typeof SaveSpectacleBodyRequestSchema> & { id?: string };

export type SaveCreativesBody = SaveCreativesBodyRequest;

type CreativeRow = {
	id: string;
	category: string;
	label: string | null;
	main: boolean;
	order: number;
	entity: { id: string; name: string; kind: CreativeView["entity"]["kind"] };
};

// a category's display position (the enum's order)
export function creativeCategoryRank(category: string) {
	return CreativeCategorySchema.options.indexOf(category as CreativeView["category"]);
}

// The creative team in display order: by category, then order inside the category
export function toCreativeViews(rows: CreativeRow[]): CreativeView[] {
	return rows
		.toSorted((a, b) => creativeCategoryRank(a.category) - creativeCategoryRank(b.category) || a.order - b.order)
		.map(({ id, category, label, main, order, entity }) => ({
			id,
			category: category as CreativeView["category"],
			label,
			main,
			order,
			entity: { id: entity.id, name: entity.name, kind: entity.kind },
		}));
}

// The tags used by the spectacles, each once, sorted
export function toTagList(spectacles: Array<{ tags: string[] }>) {
	return [...new Set(spectacles.flatMap(({ tags }) => tags))].toSorted((a, b) => a.localeCompare(b));
}

// The share of the spectacles holding each value (a spectacle counts once per value), the most held first
export function toSpectacleDistribution(valuesBySpectacle: string[][]) {
	const counts = new Map<string, number>();
	for (const values of valuesBySpectacle) {
		new Set(values).forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));
	}
	return [...counts]
		.map(([name, spectacles]) => ({
			name,
			spectacles,
			percent: Math.round((spectacles / valuesBySpectacle.length) * 100),
		}))
		.toSorted((a, b) => b.spectacles - a.spectacles || a.name.localeCompare(b.name));
}
