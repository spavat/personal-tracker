import { BookSchema, BookTypeSchema, SaveBookFieldsSchema } from "@personal-tracker/shared/reading-book";
import { z } from "zod";

// an author row: an entity picked (or created), and the name printed on the book when it differs; `hint`: the
// name given by an Open Library result, to look for in the picker (not saved)
export const BookFormSchema = SaveBookFieldsSchema.extend({
	// the edited book (none: created); the api sends it in the path
	id: BookSchema.shape.id.optional(),
	authors: z
		.array(z.object({ entityId: z.string().nonempty(), creditedAs: z.string(), hint: z.string().optional() }))
		.min(1),
	type: z.union([BookTypeSchema, z.literal("")]),
	genre: z.string(),
	subgenres: z.array(z.object({ value: z.string() })),
	tags: z.array(z.object({ value: z.string() })),
});
// the api cleans the values up (trim, empty and repeated values dropped)
export const BookFormSchemaTransformation = BookFormSchema.transform((data) => ({
	...data,
	authors: data.authors.map(({ entityId, creditedAs }) => ({ entityId, creditedAs: creditedAs.trim() || null })),
	type: data.type || null,
	genre: data.genre,
	// a subgenre only under a genre: emptying the genre drops them
	subgenres: data.genre.trim() ? data.subgenres.map(({ value }) => value) : [],
	tags: data.tags.map(({ value }) => value),
}));

export type FormData = z.input<typeof BookFormSchema>;
