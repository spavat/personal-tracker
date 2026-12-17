import { memo } from "react";
import { BarChart, Bar, Rectangle, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

import { BAR_COLOR, BAR_HIGHLIGHT_COLOR, TOOLTIP_STYLE, HOVER_CURSOR, formatHours } from "../../../charts/chart-utils";
import { getDurationString } from "../../../utils";

// Spread for a square root scale: evenly spaced hour ticks would all crowd at the top
const SQRT_TICKS = [0, 1, 5, 25, 50, 100, 200, 400, 800, 1600].map((hours) => hours * 60);

export const MusicReleaseYear = memo(function MusicReleaseYear({ data }: any) {
	const max = Math.max(0, ...data.map((d: any) => d.duration));

	return (
		<ResponsiveContainer width="100%" height={300}>
			<BarChart
				data={data}
				margin={{
					top: 5,
					right: 30,
					left: 0,
					bottom: 5,
				}}
			>
				{/* every other year, counted from the end so the last one (the unknown year) keeps its label */}
				<XAxis
					dataKey="name"
					interval={0}
					ticks={data.filter((_: any, i: number) => (data.length - 1 - i) % 2 === 0).map((d: any) => d.name)}
				/>
				<YAxis
					scale="sqrt"
					domain={[0, "dataMax"]}
					ticks={SQRT_TICKS.filter((t) => t <= max)}
					tickFormatter={formatHours}
					width={50}
				/>
				<Tooltip
					cursor={HOVER_CURSOR}
					contentStyle={TOOLTIP_STYLE}
					formatter={(value) => [getDurationString(Number(value)), "Durée"]}
				/>
				<Bar
					dataKey="duration"
					fill={BAR_COLOR}
					isAnimationActive={false}
					activeBar={<Rectangle fill={BAR_HIGHLIGHT_COLOR} />}
				/>
			</BarChart>
		</ResponsiveContainer>
	);
});
