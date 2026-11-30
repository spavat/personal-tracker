import type { CreativeCategory } from "@personal-tracker/shared/show";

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
