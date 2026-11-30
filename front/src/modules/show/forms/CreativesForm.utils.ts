import type { EntityKind } from "@personal-tracker/shared/entity";
import type { CreativeCategory, CreativeView, SaveCreativesBodyRequest } from "@personal-tracker/shared/show";

// A row of the form: the entity's kind picks the list the entity is chosen from; the label is "" when none
export interface CreativeInput {
	id?: string;
	entityId: string | null;
	kind: EntityKind;
	category: CreativeCategory;
	label: string;
	main: boolean;
}

export interface CreativesForm {
	creatives: CreativeInput[];
}

// the team as displayed (by category, then order)
export function toCreativesForm(creatives: CreativeView[]): CreativesForm {
	return {
		creatives: creatives.map(({ id, entity, category, label, main }) => ({
			id,
			entityId: entity.id,
			kind: entity.kind,
			category,
			label: label ?? "",
			main,
		})),
	};
}

// The order of a credit is its position among the rows of its category
export function toSaveCreativesBody({ creatives }: CreativesForm): SaveCreativesBodyRequest {
	const counts = new Map<CreativeCategory, number>();
	return {
		creatives: creatives.map(({ id, entityId, category, label, main }) => {
			const order = counts.get(category) ?? 0;
			counts.set(category, order + 1);
			return { id, entityId: entityId!, category, label: label.trim() || null, main, order };
		}),
	};
}
