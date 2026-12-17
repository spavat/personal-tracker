import { BarChart, Bar, XAxis, LabelList, Rectangle, Tooltip, type BarShapeProps } from "recharts";

import { getDurationString } from "../utils";
import { BAR_COLOR, BAR_HIGHLIGHT_COLOR, HOVER_CURSOR } from "./chart-utils";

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

const MyCustomRectangle = (props: BarShapeProps) => {
	return <Rectangle {...props} fill={BAR_COLOR} />;
};

export const DailyDuration = ({ data }: any) => {
	return (
		<BarChart
			data={data}
			responsive
			width="100%"
			height={400}
			margin={{
				top: 5,
				right: 30,
				left: 20,
				bottom: 5,
			}}
		>
			<XAxis dataKey="date" />
			{/* recharts only tracks the hovered bar through a Tooltip: an empty one gives the hover effect without the box */}
			<Tooltip content={() => null} cursor={HOVER_CURSOR} />
			<Bar dataKey="duration" shape={MyCustomRectangle} activeBar={<Rectangle fill={BAR_HIGHLIGHT_COLOR} />}>
				<LabelList dataKey="duration" position="top" content={renderCustomizedLabel} />
			</Bar>
		</BarChart>
	);
};
