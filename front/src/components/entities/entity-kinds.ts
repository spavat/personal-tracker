import type { EntityKind } from "@personal-tracker/shared/entity";

export const KIND_LABELS: Record<EntityKind, string> = {
	person: "Personne",
	group: "Groupe",
	organization: "Organisation",
	work: "Œuvre",
	unknown: "Inconnu",
};

// the placeholder icon of an entity without portrait
export const KIND_ICONS: Record<EntityKind, string> = {
	person: "fa-user",
	group: "fa-users",
	organization: "fa-building",
	work: "fa-clapperboard",
	unknown: "fa-question",
};
