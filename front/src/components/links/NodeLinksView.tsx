import type { Link as NodeLinkItem, NodeRef } from "@personal-tracker/shared/link";

import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { nodeLinksQuery } from "./link-api";

// A node, leading to its page when it has one: an episode to its details over its program's page, an edition to its
// book's page, an album to its details over the music list of the current month, a work nowhere (no page)
function NodeName({ node }: { node: NodeRef }) {
	const { id, label, parentId } = node;
	switch (node.type) {
		case "episode":
			return parentId ? (
				<Link
					to="/broadcast/$programId/episode/$episodeId"
					params={{ programId: parentId, episodeId: id }}
					search={{ returnTo: `/broadcast/${parentId}` }}
					// like the program's episode list: the address bar shows the program's page
					mask={{ to: "/broadcast/$programId", params: { programId: parentId } }}
				>
					{label}
				</Link>
			) : (
				<>{label}</>
			);
		case "book_edition":
			return parentId ? (
				<Link to="/book/book/$bookId" params={{ bookId: parentId }}>
					{label}
				</Link>
			) : (
				<>{label}</>
			);
		case "entity":
			return (
				<Link to="/entities/$entityId" params={{ entityId: id }}>
					{label}
				</Link>
			);
		case "book":
			return (
				<Link to="/book/book/$bookId" params={{ bookId: id }}>
					{label}
				</Link>
			);
		case "book_series":
			return (
				<Link to="/book/series/$seriesId" params={{ seriesId: id }}>
					{label}
				</Link>
			);
		case "program":
			return (
				<Link to="/broadcast/$programId" params={{ programId: id }}>
					{label}
				</Link>
			);
		case "show_spectacle":
			return (
				<Link to="/shows/spectacles/$spectacleId" params={{ spectacleId: id }}>
					{label}
				</Link>
			);
		case "show_place":
			return (
				<Link to="/shows/places/$placeId" params={{ placeId: id }}>
					{label}
				</Link>
			);
		case "album": {
			const period = Temporal.Now.plainDateISO().toPlainYearMonth().toString();
			return (
				<Link
					to="/music/list/$period/album/$albumId"
					params={{ period, albumId: id }}
					search={{ returnTo: `/music/list/${period}` }}
				>
					{label}
				</Link>
			);
		}
		case "game":
			return (
				<Link to="/game/details/$gameId" params={{ gameId: id }}>
					{label}
				</Link>
			);
		default:
			return <>{label}</>;
	}
}

function LinkItem({ link, direction }: { link: NodeLinkItem; direction: "outgoing" | "incoming" }) {
	const node = (
		<b>
			<NodeName node={link.node} />
			{link.node.subtitle && <span className="smalltext"> ({link.node.subtitle})</span>}
		</b>
	);
	return (
		<li>
			{direction === "outgoing" ? (
				<>
					{link.label} <i className="fa-solid fa-arrow-right" aria-label="vers"></i> {node}
				</>
			) : (
				<>
					{node} <i className="fa-solid fa-arrow-left" aria-label="depuis"></i> {link.label}
				</>
			)}
			{link.detail && <span className="smalltext"> · {link.detail}</span>}
		</li>
	);
}

// The links of a node, read only: what it links to, then what links to it. Nothing without any (or while loading).
export default function NodeLinksView({ nodeId }: { nodeId: string }) {
	const { data } = useQuery(nodeLinksQuery(nodeId));
	if (!data || data.outgoing.length + data.incoming.length === 0) return null;

	return (
		<section className="node-links">
			<h2>Liens</h2>
			<ul>
				{data.outgoing.map((link) => (
					<LinkItem key={link.id} link={link} direction="outgoing" />
				))}
				{data.incoming.map((link) => (
					<LinkItem key={link.id} link={link} direction="incoming" />
				))}
			</ul>
		</section>
	);
}
