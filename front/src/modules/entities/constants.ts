import type { ExternalIds } from "@personal-tracker/shared/common";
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

// an entity's ids on outside sites, with their page on that site
export const EXTERNAL_SOURCES: Record<keyof ExternalIds, { label: string; icon: string; url: (id: string) => string }> =
	{
		deezer: { label: "Deezer", icon: "fa-brands fa-deezer", url: (id) => `https://www.deezer.com/fr/artist/${id}` },
		discogs: {
			label: "Discogs",
			icon: "fa-solid fa-record-vinyl",
			url: (id) => `https://www.discogs.com/artist/${id}`,
		},
		tmdbPerson: { label: "TMDB", icon: "fa-solid fa-film", url: (id) => `https://www.themoviedb.org/person/${id}` },
		wikidata: {
			label: "Wikidata",
			icon: "fa-solid fa-book-atlas",
			url: (id) => `https://www.wikidata.org/wiki/${id}`,
		},
		openLibrary: {
			label: "Open Library",
			icon: "fa-solid fa-book",
			url: (id) => `https://openlibrary.org/authors/${id}`,
		},
	};
