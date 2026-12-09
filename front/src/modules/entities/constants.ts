import type { EntityKind, EntityWorkMedium } from "@personal-tracker/shared/entity";

export const MODULE_NAME = "Répertoire";

export const KIND_LABELS: Record<EntityKind, string> = {
	person: "Personne",
	group: "Groupe",
	organization: "Organisation",
	work: "Œuvre",
	unknown: "Inconnu",
};

// what a work entity is (a soundtrack's movie, a cast recording's show…)
export const MEDIUM_LABELS: Record<EntityWorkMedium, string> = {
	show: "Spectacle",
	movie: "Film",
	game: "Jeu vidéo",
	series: "Série",
	compilation: "Compilation",
};

// the placeholder icon of an entity without portrait
export const KIND_ICONS: Record<EntityKind, string> = {
	person: "fa-user",
	group: "fa-users",
	organization: "fa-building",
	work: "fa-clapperboard",
	unknown: "fa-question",
};

// whether the entity page groups its performances by spectacle (the key of the former show artist page)
export const GROUP_BY_SPECTACLE_KEY = "show_artist_details_groupBySpectacle";
