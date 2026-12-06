import type { CreativeCategory, SpectacleType } from "@personal-tracker/shared/show";

export const MODULE_NAME = "Spectacles";

// in display order (the order of CreativeCategorySchema)
export const CREATIVE_CATEGORY_LABELS: Record<CreativeCategory, string> = {
	writing: "Écriture",
	direction: "Mise en scène",
	choreography: "Chorégraphie",
	music: "Musique",
	set: "Scénographie",
	costumes: "Costumes & maquillage",
	lighting: "Lumières",
	sound: "Son",
	video: "Vidéo",
	effects: "Effets & illusions",
	casting: "Casting",
	production: "Production",
	other: "Autre",
};

// in the order of SpectacleTypeSchema
export const SPECTACLE_TYPE_LABELS: Record<SpectacleType, string> = {
	musical: "Comédie musicale",
	"musical-show": "Spectacle musical",
	theatre: "Théâtre",
	concert: "Concert",
	dance: "Danse",
	cabaret: "Cabaret / Burlesque",
	comedy: "Humour",
	opera: "Opéra",
	circus: "Cirque / Magie",
	other: "Autre",
};
