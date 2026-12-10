import { EntityKindSchema } from "@personal-tracker/shared/entity";
import { Game, GameContributorRoleSchema, GameSchema, GameStatusSchema } from "@personal-tracker/shared/game";
import { z } from "zod";

import type { CreditRole } from "../../../components/entities/CreditRows";

import { ROLE_LABELS } from "../utils";

type StoreIds = NonNullable<Game["storeIds"]>;
export type StoreIdKey = keyof StoreIds;

export const STORE_ID_LABELS: Record<StoreIdKey, string> = {
	steam: "Steam (appid)",
	gog: "GOG",
	epic: "Epic",
	battleNet: "Battle.net",
	ubisoftConnect: "Ubisoft Connect",
};

const CreditRowSchema = z.object({
	// "" until an entity is picked: such a row is not saved
	entityId: z.string(),
	kind: EntityKindSchema,
	role: GameContributorRoleSchema,
	creditedAs: z.string(),
});
type CreditRow = z.infer<typeof CreditRowSchema>;

export const GAME_CREDIT_ROLES: Array<CreditRole> = [
	{ value: "developer", label: ROLE_LABELS.developer, kind: "organization" },
	{ value: "publisher", label: ROLE_LABELS.publisher, kind: "organization" },
	{ value: "music", label: ROLE_LABELS.music, kind: "person" },
	{ value: "writer", label: ROLE_LABELS.writer, kind: "person" },
	{ value: "director", label: ROLE_LABELS.director, kind: "person" },
];

// storeIds is edited as a list of { key, value } rows (most games are owned on a single store)
export const GameFormSchema = GameSchema.omit({
	plays: true,
	storeIds: true,
	contributors: true,
	status: true,
	genre: true,
	subgenres: true,
})
	.partial({ id: true })
	.extend({
		status: z.union([GameStatusSchema, z.literal("")]),
		genre: z.string().optional(),
		subgenres: z.array(z.object({ value: z.string() })).optional(),
		contributors: z.array(CreditRowSchema).optional(),
		storeIds: z.array(z.object({ key: z.string(), value: z.string() })).optional(),
	});

type FormData = z.input<typeof GameFormSchema>;
export interface GameInputs {
	game?: FormData;
}

export const toStoreIdRows = (storeIds: Game["storeIds"]) =>
	Object.entries(storeIds ?? {}).map(([key, value]) => ({ key, value: value ?? "" }));

export const toCreditRows = (contributors: Game["contributors"]): CreditRow[] =>
	contributors.map(({ entityId, kind, role, creditedAs }) => ({
		entityId,
		kind,
		role,
		creditedAs: creditedAs ?? "",
	}));

export const onSubmitGame = (data: GameInputs) => {
	const { storeIds, contributors, status, genre = "", subgenres = [], ...game } = GameFormSchema.parse(data.game);
	return {
		...game,
		status: status || null,
		genre,
		// a subgenre only under a genre: emptying the genre drops them
		subgenres: genre.trim() ? subgenres.map(({ value }) => value) : [],
		contributors: (contributors ?? [])
			.filter(({ entityId }) => entityId)
			.map(({ entityId, role, creditedAs }) => ({ entityId, role, creditedAs: creditedAs.trim() || null })),
		storeIds: (storeIds ?? []).reduce((acc: StoreIds, { key, value }) => {
			if (key in STORE_ID_LABELS && value.trim()) {
				acc[key as StoreIdKey] = value.trim();
			}
			return acc;
		}, {}),
	};
};
