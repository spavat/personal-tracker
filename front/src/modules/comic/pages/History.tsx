import type { WorkOverview } from "@personal-tracker/shared/comic";

import { Outlet, useLocation, useNavigate } from "@tanstack/react-router";

import PeriodSelector from "../../../components/display/PeriodSelector";
import { HeaderPortal } from "../../../components/layout/HeaderPortal";
import { useIsOwner } from "../../../hooks/use-is-owner";
import { useYearChanger } from "../../../hooks/use-year-changer";
import { formatMonth } from "../../../utils";
import { comicHistory } from "../api";
import CardWork from "../components/CardWork";

export default function History({ year }: { year: string }) {
	const navigate = useNavigate();
	const location = useLocation();
	const isOwner = useIsOwner();
	const [period, listQuery, goPrevious, goNext, canGoPrevious, canGoNext] = useYearChanger({
		...comicHistory,
		navigationIsDisabled: (period: string, delta: "previous" | "next") => {
			if (delta === "next" && period >= String(Temporal.Now.plainDateISO().year)) {
				return true;
			} else if (delta === "previous" && period <= "2022") {
				return true;
			}
			return false;
		},
		initialPeriod: year,
	});

	// by the month of their last reading
	const byMonth = listQuery.data.reduce<Record<string, Array<WorkOverview>>>((agg, work) => {
		const month = (work.readings?.at(-1)?.date ?? "").substring(5, 7);
		(agg[month] ??= []).push(work);
		return agg;
	}, {});
	const months = Object.keys(byMonth).sort((k1, k2) => k2.localeCompare(k1));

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

			{months.map((month) => (
				<div key={month}>
					<h2>
						{formatMonth(`${period}-${month}-01`)} ({byMonth[month].length})
					</h2>
					<div className="grid">
						{byMonth[month].map((work) => (
							<CardWork key={work.id} work={work} />
						))}
					</div>
				</div>
			))}
			{isOwner && (
				<div className="fab-container">
					<button
						type="button"
						className="fab-main"
						title="Ajouter une œuvre"
						onClick={() =>
							navigate({
								to: "/comic/history/$year/add",
								params: { year: period },
								search: { returnTo: location.pathname },
								replace: true,
								resetScroll: false,
								mask: {
									to: "/comic/history/$year",
									params: { year: period },
								},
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
