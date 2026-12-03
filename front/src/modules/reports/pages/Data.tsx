import { useNavigate } from "@tanstack/react-router";
import { useDeferredValue } from "react";

import PeriodSelector from "../../../components/display/PeriodSelector";
import { HeaderPortal } from "../../../components/layout/HeaderPortal";
import PageTitle from "../../../components/layout/PageTitle";
import { PendingContent } from "../../../components/status/PendingContent";
import { WidgetBoundary } from "../../../components/status/WidgetBoundary";
import MiniMusicalReport from "../components/MiniMusicalReport";
import MiniMusicReport from "../components/MiniMusicReport";
import MiniReadingReport from "../components/MiniReadingReport";

export default function Data({ year }: { year: string }) {
	const navigate = useNavigate();
	// keep the previous year displayed (dimmed) while the new one loads
	const shownYear = useDeferredValue(year);
	const isPending = shownYear !== year;

	function changeYear(delta: number) {
		navigate({ to: "/reports/data/$year", params: { year: String(Number(year) + delta) } });
	}

	return (
		<>
			<PageTitle title="Bilan" />
			<HeaderPortal>
				<PeriodSelector
					period={`Année ${year}`}
					goPrevious={() => changeYear(-1)}
					goNext={() => changeYear(1)}
					canGoPrevious={true}
					canGoNext={true}
					type="year"
				/>
			</HeaderPortal>

			<PendingContent isPending={isPending}>
				<div className="stats">
					<h2>Musique</h2>
					<WidgetBoundary>
						<MiniMusicReport year={shownYear} />
					</WidgetBoundary>

					<h2>Lecture / Livres</h2>
					<WidgetBoundary>
						<MiniReadingReport year={shownYear} />
					</WidgetBoundary>

					<h2>Spectacles</h2>
					<WidgetBoundary>
						<MiniMusicalReport year={shownYear} />
					</WidgetBoundary>
				</div>
			</PendingContent>
		</>
	);
}
