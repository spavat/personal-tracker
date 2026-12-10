import * as z from "zod";

// Directed links between two nodes (core.link), see .scratch/links/spec.md

// The types of the linkable rows (core.node.type)
export const NodeTypeSchema = z.enum([
	"entity",
	"book",
	"book_series",
	"book_edition",
	"program",
	"episode",
	"show_work",
	"show_spectacle",
	"show_place",
	"album",
	"game",
]);
export type NodeType = z.infer<typeof NodeTypeSchema>;

// A node as shown in a picker or a link list. subtitle: what tells apart two nodes of the same label (an episode's
// program, an edition's book, an album's artists), null for the other types. parentId: the node whose page shows it (an episode's
// program, an edition's book), null for the other types
export const NodeRefSchema = z.object({
	id: z.uuid(),
	type: NodeTypeSchema,
	label: z.string(),
	subtitle: z.string().nullable(),
	parentId: z.uuid().nullable(),
});
export type NodeRef = z.infer<typeof NodeRefSchema>;

// A link seen from one of its ends: `node` is the other end
export const LinkSchema = z.object({
	id: z.uuid(),
	label: z.string(),
	detail: z.string().nullable(),
	node: NodeRefSchema,
});
export type Link = z.infer<typeof LinkSchema>;

export const NodeParamsRequestSchema = z.object({ id: z.uuid() });

//
// SEARCH (node picker)
//
export const NodeSearchQuerystringRequestSchema = z.object({
	q: z.string().trim().optional(),
	type: NodeTypeSchema.optional(),
});
export type NodeSearchQuerystringRequest = z.infer<typeof NodeSearchQuerystringRequestSchema>;
export const NodeSearchResponseSchema = z.array(NodeRefSchema);

//
// LINKS OF A NODE
//
export const NodeLinksResponseSchema = z.object({
	outgoing: z.array(LinkSchema),
	incoming: z.array(LinkSchema),
});
export type NodeLinks = z.infer<typeof NodeLinksResponseSchema>;

//
// SAVE: replaces the node's outgoing links. A row with an id updates that link, one without creates a link, the
// outgoing links not sent are deleted. The incoming links are never touched.
//
export const SaveNodeLinkSchema = z.object({
	id: z.uuid().optional(),
	toNodeId: z.uuid(),
	label: z.string().trim().nonempty().max(100),
	detail: z
		.string()
		.trim()
		.max(100)
		.nullable()
		.default(null)
		.transform((detail) => detail || null),
});
export const SaveNodeLinksBodyRequestSchema = z.object({ links: z.array(SaveNodeLinkSchema) });
export type SaveNodeLinksBody = z.infer<typeof SaveNodeLinksBodyRequestSchema>;
export const SaveNodeLinksResponseSchema = z.array(LinkSchema);

// GET /links/labels: the labels already given, for the suggestions
export const LinkLabelsResponseSchema = z.array(z.string());
