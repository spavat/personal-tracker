import { Link } from "@tanstack/react-router";

import type { SeriesRoute } from "./SeriesPath";

// The series of a domain, by title, with the series holding each and the count of its members
export default function SeriesTable({
	series,
	to,
	countLabel,
}: {
	series: Array<{ id: string; title: string; count: number; parents: Array<{ title: string }> }>;
	to: SeriesRoute;
	// "Livres", "Œuvres"
	countLabel: string;
}) {
	return (
		<table className="list series alternate responsive">
			<thead>
				<tr>
					<th className="cell-index"></th>
					<th className="cell-text">Série</th>
					<th className="cell-number">{countLabel}</th>
				</tr>
			</thead>
			<tbody>
				{series.map((item, i) => (
					<tr key={item.id}>
						<td className="cell-index">{i + 1}</td>
						<td className="cell-text">
							<Link to={to} params={{ seriesId: item.id }}>
								{item.title}
							</Link>
							{item.parents.length > 0 && (
								<span className="smalltext">
									{" "}
									· dans {item.parents.map(({ title }) => title).join(", ")}
								</span>
							)}
						</td>
						<td className="cell-number" data-label={countLabel}>
							{item.count}
						</td>
					</tr>
				))}
			</tbody>
		</table>
	);
}
