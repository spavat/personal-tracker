import { Link } from "@tanstack/react-router";

// the page of a series, in each domain
export type SeriesRoute = "/book/series/$seriesId" | "/comic/series/$seriesId";

type SeriesInPath = {
	id: string;
	title: string;
	positionLabel: string | null;
	parents: Array<{ id: string; title: string }>;
};

// A series a book or a work is in, after the series holding it, then its label:
// "Terre du Milieu › Le Seigneur des anneaux #1"
export default function SeriesPath({ series, to }: { series: SeriesInPath; to: SeriesRoute }) {
	return (
		<>
			{series.parents.map((parent) => (
				<span key={parent.id}>
					<Link to={to} params={{ seriesId: parent.id }}>
						{parent.title}
					</Link>
					{" › "}
				</span>
			))}
			<Link to={to} params={{ seriesId: series.id }}>
				{series.title}
			</Link>
			{series.positionLabel && ` #${series.positionLabel}`}
		</>
	);
}
