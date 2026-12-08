import { Link } from "@tanstack/react-router";

import type { SeriesRoute } from "./SeriesPath";

// "Dans : Terre du Milieu, Œuvres de Tolkien": the series holding this one
export default function SeriesParents({
	parents,
	to,
}: {
	parents: Array<{ id: string; title: string }>;
	to: SeriesRoute;
}) {
	if (!parents.length) {
		return null;
	}
	return (
		<p>
			Dans :{" "}
			{parents.map((parent, i) => (
				<span key={parent.id}>
					{i > 0 && ", "}
					<Link to={to} params={{ seriesId: parent.id }}>
						{parent.title}
					</Link>
				</span>
			))}
		</p>
	);
}
