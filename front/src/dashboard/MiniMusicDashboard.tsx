import { useSuspenseQuery } from "@tanstack/react-query";

import { DailyDuration } from "../charts/DailyDuration";
import { getFortnightStats } from "../modules/music/api";

export default function MiniMusicDashboard() {
	const { data } = useSuspenseQuery({
		queryKey: ["music", "fortnight"],
		queryFn: getFortnightStats,
	});
	return (
		<div>
			<p>Ecoute durant les 2 semaines</p>
			<DailyDuration data={data} />
		</div>
	);
}
