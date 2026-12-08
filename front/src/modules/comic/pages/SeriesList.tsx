import { useSuspenseQuery } from "@tanstack/react-query";
import { Outlet, useLocation, useNavigate } from "@tanstack/react-router";

import SeriesTable from "../../../components/series/SeriesTable";
import { useIsOwner } from "../../../hooks/use-is-owner";
import { seriesListQuery } from "../api";

export default function SeriesList() {
	const navigate = useNavigate();
	const location = useLocation();
	const isOwner = useIsOwner();
	const { data: series } = useSuspenseQuery(seriesListQuery());

	return (
		<>
			<h2>Séries</h2>
			<SeriesTable
				series={series.map(({ nbWorks, ...item }) => ({ ...item, count: nbWorks }))}
				to="/comic/series/$seriesId"
				countLabel="Œuvres"
			/>
			{isOwner && (
				<div className="fab-container">
					<button
						type="button"
						className="fab-main"
						title="Ajouter une série"
						onClick={() =>
							navigate({
								to: "/comic/series/add",
								search: { returnTo: location.pathname },
								replace: true,
								resetScroll: false,
								mask: { to: "/comic/series" },
							})
						}
					>
						<div className="pulse"></div>
						<div className="heart-line">
							<i className="fa-solid fa-plus"></i>
						</div>
					</button>
				</div>
			)}
			<Outlet />
		</>
	);
}
