import { useNavigate } from "@tanstack/react-router";

import PeriodSelector from "../../../components/display/PeriodSelector";
import { HeaderPortal } from "../../../components/layout/HeaderPortal";
import PageTitle from "../../../components/layout/PageTitle";

export default function Wrapped({ year }: { year: string }) {
	const navigate = useNavigate();

	function changeYear(delta: number) {
		navigate({ to: "/reports/wrapped/$year", params: { year: String(Number(year) + delta) } });
	}

	return (
		<>
			<PageTitle title="Wrapped" />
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
		</>
	);
}
