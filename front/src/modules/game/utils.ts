import type { GameContributor, GameContributorRole, GameStatus } from "@personal-tracker/shared/game";

export const STATUS_LABELS: Record<GameStatus, string> = {
	"in-progress": "En cours",
	paused: "En pause",
	complete: "Terminé",
	abandoned: "Abandonné",
};

export const ROLE_LABELS: Record<GameContributorRole, string> = {
	developer: "Développeur",
	publisher: "Éditeur",
	music: "Musique",
	writer: "Scénario",
	director: "Réalisation",
};

// the names credited for a role, in credit order ("Rudolf Kremers, Alex May")
export function creditNames(contributors: GameContributor[], role: GameContributorRole) {
	return contributors
		.filter((credit) => credit.role === role)
		.map((credit) => credit.creditedAs ?? credit.name)
		.join(", ");
}

// the contributors of each role, in the roles' order
export function contributorsByRole(contributors: GameContributor[]): Array<[GameContributorRole, GameContributor[]]> {
	return (Object.keys(ROLE_LABELS) as GameContributorRole[]).flatMap((role) => {
		const credits = contributors.filter((credit) => credit.role === role);
		return credits.length ? [[role, credits] as [GameContributorRole, GameContributor[]]] : [];
	});
}
