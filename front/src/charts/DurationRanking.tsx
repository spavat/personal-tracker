import { Link, type LinkProps } from "@tanstack/react-router";
import { memo, useState } from "react";
import {
	BarChart,
	Bar,
	XAxis,
	YAxis,
	ResponsiveContainer,
	BarShapeProps,
	Rectangle,
	CartesianGrid,
	LabelList,
	Text,
	Tooltip,
} from "recharts";

import { getDurationString } from "../utils";
import { BAR_COLOR, BAR_HIGHLIGHT_COLOR, GRID_COLOR, HOVER_CURSOR, formatHours, hourTicks } from "./chart-utils";

export const DurationRanking = memo(function DurationRanking({
	data,
	setSelected,
	linkOf,
}: {
	data: any;
	setSelected?: (val: string) => void;
	linkOf?: (key: string) => LinkProps;
}) {
	const [key, setKey] = useState<string>("");
	const height = data.length * 20 + 50;
	const ticks = hourTicks(data?.[0]?.duration ?? 0);

	const renderCell = (props: BarShapeProps) => {
		return (
			<Rectangle
				{...props}
				cursor={setSelected ? "pointer" : undefined}
				fill={key === props.name ? BAR_HIGHLIGHT_COLOR : BAR_COLOR}
			/>
		);
	};

	return (
		<ResponsiveContainer width="100%" height={height}>
			<BarChart data={data} width={1000} height={height} layout="vertical" margin={{ right: 90 }}>
				<CartesianGrid horizontal={false} stroke={GRID_COLOR} strokeDasharray="3 3" />
				<XAxis
					dataKey="duration"
					type="number"
					ticks={ticks}
					domain={[0, ticks.at(-1) ?? 0]}
					tickFormatter={formatHours}
				/>
				<YAxis
					dataKey="name"
					type="category"
					width={200}
					interval={0}
					tick={
						linkOf &&
						((props: any) => (
							<Link {...linkOf(data[props.payload.index].key)}>
								<Text {...props}>{props.payload.value}</Text>
							</Link>
						))
					}
				/>
				{/* recharts only tracks the hovered bar through a Tooltip: an empty one gives the hover effect without the box */}
				<Tooltip content={() => null} cursor={HOVER_CURSOR} />
				<Bar
					dataKey="duration"
					isAnimationActive={false}
					onClick={(e) => {
						if (setSelected) {
							setKey(e.name ?? ""); // TODO why ?? ""
							setSelected?.(e.name ?? ""); // TODO why ?? ""
						}
					}}
					shape={renderCell}
				>
					<LabelList
						dataKey="duration"
						position="right"
						formatter={(value) => getDurationString(Number(value))}
					/>
				</Bar>
			</BarChart>
		</ResponsiveContainer>
	);
});
