import { useSuspenseQuery } from "@tanstack/react-query";

import { DailyDuration } from "../charts/DailyDuration";
import { getFortnightStats } from "../modules/broadcast/api";
export default function MiniBroadcastDashboard() {
	const { data } = useSuspenseQuery({
		queryKey: ["broadcast", "fortnight"],
		queryFn: getFortnightStats,
	});
	return (
		<div>
			<p>Ecoute/Visionnage durant les 2 semaines</p>
			<DailyDuration data={data} />
		</div>
	);
}
