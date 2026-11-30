import type { ArtistDetailsResponse, ArtistView } from "@personal-tracker/shared/show";

import { portraitUrl } from "../../entities/entity.entity.js";
import { creativeCategoryRank } from "../spectacles/spectacle.entity.js";

// An artist is a person entity: its portrait is the entity's
export function toArtistView(artist: { id: string; name: string; pictureKey: string | null }): ArtistView {
	return {
		id: artist.id,
		name: artist.name,
		picture: portraitUrl(artist.id, artist.pictureKey),
	};
}

type CreativeCreditRow = {
	id: string;
	category: string;
	label: string | null;
	spectacleId: string;
	spectacleName: string;
};

// The artist's creative credits, by spectacle name, then category (display order), then order
export function toCreativeCredits(rows: CreativeCreditRow[]): ArtistDetailsResponse["creatives"] {
	return rows
		.toSorted(
			(a, b) =>
				a.spectacleName.localeCompare(b.spectacleName) ||
				creativeCategoryRank(a.category) - creativeCategoryRank(b.category),
		)
		.map(({ id, category, label, spectacleId, spectacleName }) => ({
			id,
			category: category as ArtistDetailsResponse["creatives"][number]["category"],
			label,
			spectacle: { id: spectacleId, name: spectacleName },
		}));
}
