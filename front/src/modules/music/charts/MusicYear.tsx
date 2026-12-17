import { memo } from "react";
import { BarChart, Bar, XAxis, ResponsiveContainer, LabelList, Rectangle, Tooltip } from "recharts";

import { BAR_COLOR, BAR_HIGHLIGHT_COLOR, HOVER_CURSOR } from "../../../charts/chart-utils";
import { getDurationString } from "../../../utils";

const renderCustomizedLabel = (props: any) => {
	const { x, y, width, value } = props;
	const radius = 10;

	return (
		<g>
			<text x={x + width / 2} y={y - radius} fill="#fff" textAnchor="middle" dominantBaseline="middle">
				{getDurationString(value)}
			</text>
		</g>
	);
};

export const MusicYear = memo(({ data }: any) => {
	return (
		<ResponsiveContainer width="100%" height={300}>
			<BarChart
				data={data}
				margin={{
					top: 5,
					right: 30,
					left: 20,
					bottom: 5,
				}}
			>
				<XAxis dataKey="name" />
				{/* recharts only tracks the hovered bar through a Tooltip: an empty one gives the hover effect without the box */}
				<Tooltip content={() => null} cursor={HOVER_CURSOR} />
				<Bar
					dataKey="duration"
					fill={BAR_COLOR}
					isAnimationActive={false}
					activeBar={<Rectangle fill={BAR_HIGHLIGHT_COLOR} />}
				>
					<LabelList dataKey="duration" position="top" content={renderCustomizedLabel} />
				</Bar>
			</BarChart>
		</ResponsiveContainer>
	);
});
