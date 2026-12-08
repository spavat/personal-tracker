import {
	SaveSpectacleBodyRequestSchema,
	SpectacleDetailsResponse,
	SpectacleSchema,
	SpectacleTypeSchema,
} from "@personal-tracker/shared/show";
import z from "zod";

// an empty input is stored as null
const emptyToNull = (val: unknown) => (val === "" ? null : val);

const SpectacleInfoInsideFormSchema = SaveSpectacleBodyRequestSchema.omit({ models: true }).extend({
	// the edited spectacle: the api sends it in the path
	id: SpectacleSchema.shape.id,
	description: z.preprocess(emptyToNull, z.string().nullable()),
	descriptionSource: z.preprocess(emptyToNull, z.url().nullable()),
	tracklist: z.preprocess(emptyToNull, z.string().nullable()),
	type: z.union([SpectacleTypeSchema, z.literal("")]),
	tags: z.array(z.object({ value: z.string() })),
	// an empty row is dropped
	links: z.array(
		z.object({
			value: z
				.string()
				.trim()
				.refine((v) => !v || URL.canParse(v)),
		}),
	),
});

// the api cleans the tags up (trim, lowercase, empty and repeated values dropped)
export const SpectacleInfoFormSchema = z.object({
	spectacle: SpectacleInfoInsideFormSchema.transform((spectacle) => ({
		...spectacle,
		type: spectacle.type || null,
		tags: spectacle.tags.map(({ value }) => value),
		links: spectacle.links.map(({ value }) => value).filter(Boolean),
	})),
});
export type SpectacleInfoForm = z.input<typeof SpectacleInfoFormSchema>;

export const toSpectacleInfoForm = (data: SpectacleDetailsResponse): SpectacleInfoForm => ({
	spectacle: {
		id: data.id,
		name: data.name,
		workId: data.workId,
		description: data.description ?? "",
		descriptionSource: data.descriptionSource ?? "",
		links: (data.links ?? []).map((value) => ({ value })),
		tracklist: data.tracklist ?? "",
		type: data.type ?? "",
		tags: data.tags.map((value) => ({ value })),
	},
});
