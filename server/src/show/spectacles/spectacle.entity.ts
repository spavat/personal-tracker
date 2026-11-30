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
