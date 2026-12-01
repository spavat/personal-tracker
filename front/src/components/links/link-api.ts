import {
	type Link,
	type NodeLinks,
	type NodeRef,
	type NodeType,
	type SaveNodeLinksBody,
	SaveNodeLinksBodyRequestSchema,
} from "@personal-tracker/shared/link";
import { keepPreviousData, queryOptions } from "@tanstack/react-query";

import { fetchJson, sendJson, withQuery } from "../../api-utils";
import { API_BASE_URL } from "../../config";

// Links between two nodes (core links), see .scratch/links/spec.md

// the node picker: the nodes of a type whose label contains the search
export const nodesQuery = (type: NodeType, q: string) =>
	queryOptions({
		queryKey: ["nodes", type, q],
		queryFn: () => fetchJson<NodeRef[]>(withQuery(`${API_BASE_URL}/nodes`, { type, q })),
		// the previous results stay shown while the next search loads
		placeholderData: keepPreviousData,
	});

export const nodeLinksQuery = (nodeId: string) =>
	queryOptions({
		queryKey: ["links", nodeId],
		queryFn: () => fetchJson<NodeLinks>(`${API_BASE_URL}/nodes/${nodeId}/links`),
	});

export const linkLabelsQuery = () =>
	queryOptions({
		queryKey: ["links", "labels"],
		queryFn: () => fetchJson<string[]>(`${API_BASE_URL}/links/labels`),
	});

// Replaces the node's outgoing links
export function saveNodeLinks(nodeId: string, body: SaveNodeLinksBody) {
	return sendJson<Link[]>(`${API_BASE_URL}/nodes/${nodeId}/links`, "PUT", SaveNodeLinksBodyRequestSchema.parse(body));
}
