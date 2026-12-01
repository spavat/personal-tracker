import type { NodeRef, NodeType } from "@personal-tracker/shared/link";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import SearchSelect from "../form/SearchSelect";
import { nodesQuery } from "./link-api";

type NodeSearchSelectProps = {
	type: NodeType;
	value: NodeRef | null;
	onChange: (node: NodeRef | null) => void;
	"aria-label"?: string;
};

// Picks a node of a type, searched by the server (its subtitle shown after its label)
export default function NodeSearchSelect({ type, value, onChange, ...props }: NodeSearchSelectProps) {
	const [search, setSearch] = useState("");
	const { data = [] } = useQuery(nodesQuery(type, search.trim()));
	// the selected node stays an item, even when the search doesn't find it
	const nodes = value && !data.some(({ id }) => id === value.id) ? [value, ...data] : data;

	return (
		<SearchSelect
			items={nodes.map(({ id, label, subtitle }) => ({ id, name: label, otherName: subtitle }))}
			value={value?.id}
			onChange={(id) => onChange(nodes.find((node) => node.id === id) ?? null)}
			onSearchChange={setSearch}
			emptyLabel="Aucun résultat"
			clearTitle="Effacer"
			{...props}
		/>
	);
}
