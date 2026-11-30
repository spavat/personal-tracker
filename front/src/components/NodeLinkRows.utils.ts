import type { Link, NodeRef, NodeType, SaveNodeLinksBody } from "@personal-tracker/shared/link";

// An outgoing link of a form: its target (picked among the nodes of a type), its relation and detail (free texts).
// id: the saved link it stands for, none for a new one
export interface LinkInput {
	id?: string;
	type: NodeType;
	node: NodeRef | null;
	label: string;
	detail: string;
}

export function toLinkInputs(links: Array<Link> | undefined): Array<LinkInput> {
	return (links ?? []).map(({ id, label, detail, node }) => ({
		id,
		type: node.type,
		node,
		label,
		detail: detail ?? "",
	}));
}

// The rows as the API saves them: the rows without target or label left out
export function toSaveLinks(rows: Array<LinkInput> | undefined): SaveNodeLinksBody {
	return {
		links: (rows ?? []).flatMap(({ id, node, label, detail }) =>
			node && label.trim() ? [{ id, toNodeId: node.id, label: label.trim(), detail: detail.trim() || null }] : [],
		),
	};
}
