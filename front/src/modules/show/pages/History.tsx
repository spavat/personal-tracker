import { PerformanceView } from "@personal-tracker/shared/show";
import { Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { Fragment } from "react/jsx-runtime";

import PeriodSelector from "../../../components/display/PeriodSelector";
import { HeaderPortal } from "../../../components/layout/HeaderPortal";
import PageTitle from "../../../components/layout/PageTitle";
import { useIsOwner } from "../../../hooks/use-is-owner";
import { useYearChanger } from "../../../hooks/use-year-changer";
import { formatMonth } from "../../../utils";
import { performanceHistory } from "../api";
import { CastingIcon } from "../components/CastingIcon";
import { MODULE_NAME } from "../constants";
import { formatShowDate, mediaSrc } from "../utils";

export default function History({ year }: { year: string }) {
	const navigate = useNavigate();
	const isOwner = useIsOwner();
	const location = useLocation();
	const [period, listQuery, goPrevious, goNext, canGoPrevious, canGoNext] = useYearChanger({
		...performanceHistory,
		navigationIsDisabled: (period: string, delta: "previous" | "next") => {
			const futureYear = String(Temporal.Now.plainDateISO().add({ years: 2 }).year);
			if (delta === "next" && period >= futureYear) {
				return true;
			} else if (delta === "previous" && period <= "2021") {
				return true;
			}
			return false;
		},
		initialPeriod: year,
	});

	const groups: Record<string, { name: string; performances: Array<PerformanceView> }> = {};
	listQuery.data.forEach((perf) => {
		const month = perf.date.substring(5, 7);
		if (!groups[month]) {
			groups[month] = {
				name: formatMonth(`${period}-${month}-01`),
				performances: [],
			};
		}
		groups[month].performances.push(perf);
	});
	const sortedMonths = Object.keys(groups).toSorted((a, b) => b.localeCompare(a));

	// newest first: count down so #1 stays the first performance of the year
	let index = listQuery.data.filter((perf) => !perf.canceled).length;
	return (
		<>
			<HeaderPortal>
				<PeriodSelector
					period={`Année ${period}`}
					goPrevious={goPrevious}
					goNext={goNext}
					canGoPrevious={canGoPrevious()}
					canGoNext={canGoNext()}
					type="year"
				/>
			</HeaderPortal>

			<PageTitle title={`${MODULE_NAME} > Historique ${period}`} />
			<h2>Spectacles de l'année {period}</h2>

			<table className="list performances alternate responsive">
				<thead>
					<tr>
						<th className="cell-index"></th>
						<th className="cell-date">Date</th>
						<th className="cell-text">Spectacle</th>
						<th className="cell-text">Lieu</th>
						<th className="cell-icon">Pays</th>
						<th className="cell-text">Place</th>
						<th className="cell-icon">Casting</th>
					</tr>
				</thead>
				<tbody>
					{sortedMonths.map((month) => {
						const group = groups[month];
						return (
							<Fragment key={month}>
								<tr>
									<td colSpan={7}>
										<span className="title">{group.name}</span>{" "}
										<span className="subtitle">
											{group.performances.length > 1 && <>({group.performances.length})</>}
										</span>
									</td>
								</tr>
								{group.performances.map((show) => {
									const [date, time] = formatShowDate(show.date).split(" ");
									return (
										<tr key={show.id} className={show.canceled ? "canceled" : ""}>
											<td className="cell-index">{!show.canceled && index--}</td>
											<td className="cell-date" data-label="Date">
												<Link
													to="/shows/performances/$performanceId"
													params={{ performanceId: String(show.id) }}
												>
													{date}
												</Link>{" "}
												<span className="smalltext">{time}</span>
											</td>
											<td className="cell-text">
												<b>
													{show.posterUrl && (
														<img
															src={mediaSrc(show.posterUrl)}
															alt=""
															className="poster-thumb in-list"
															style={{ viewTransitionName: `poster-${show.id}` }}
															loading="lazy"
														/>
													)}
													<Link
														to="/shows/spectacles/$spectacleId"
														params={{ spectacleId: String(show.spectacle.id) }}
														viewTransition
													>
														{show.spectacle.name}
													</Link>
												</b>
											</td>
											<td className="cell-text" data-label="Lieu">
												<Link
													to="/shows/places/$placeId"
													params={{ placeId: String(show.place?.id) }}
													viewTransition
												>
													{show.place?.name}
												</Link>
											</td>
											<td className="cell-icon" data-label="Pays">
												<span className={`fi fi-${show.place?.country}`}></span>
											</td>
											<td className="cell-text" data-label="Place">
												{show.seat ? <> 🎫 {show.seat}</> : ""}
											</td>
											<td className="cell-icon" data-label="Casting">
												<CastingIcon {...show} />
											</td>
										</tr>
									);
								})}
							</Fragment>
						);
					})}
				</tbody>
			</table>
			<Outlet />
			{isOwner && (
				<div className="fab-container">
					<button
						type="button"
						className="fab-main"
						aria-label="Ajouter une représentation"
						onClick={() =>
							navigate({
								to: "/shows/history/$year/add",
								params: { year },
								search: { returnTo: location.pathname },
								replace: true,
								resetScroll: false,
								mask: { to: "/shows/history/$year", params: { year } },
							})
						}
					>
						<div className="pulse"></div>
						<div className="heart-line" aria-hidden="true">
							<i className="fa-solid fa-plus"></i>
						</div>
					</button>
				</div>
			)}
		</>
	);
}
