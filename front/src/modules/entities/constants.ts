import type { EntityWorkMedium } from "@personal-tracker/shared/entity";

export const MODULE_NAME = "Répertoire";

// what a work entity is (a soundtrack's movie, a cast recording's show…)
export const MEDIUM_LABELS: Record<EntityWorkMedium, string> = {
	show: "Spectacle",
	movie: "Film",
	game: "Jeu vidéo",
	series: "Série",
	compilation: "Compilation",
};

// whether the entity page groups its performances by spectacle (the key of the former show artist page)
export const GROUP_BY_SPECTACLE_KEY = "show_artist_details_groupBySpectacle";
