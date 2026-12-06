export const SEGMENT_COLORS = ["#fbbf24", "#f472b6", "#60a5fa", "#34d399"];
export const OTHER_COLOR = "rgb(255 255 255 / 30%)";
const MAX_SEGMENTS = 4;

export type Segment = { name: string; weight: number; percent: number; color: string };

// the biggest shares, the rest gathered as "Autres"
export function toSegments(items: Array<{ name: string; weight: number; percent: number }>) {
	const shown = items.length > MAX_SEGMENTS ? items.slice(0, MAX_SEGMENTS - 1) : items;
	const rest = items.slice(shown.length);
	return [
		...shown.map((item, index) => ({ ...item, color: SEGMENT_COLORS[index] })),
		...(rest.length
			? [
					{
						name: "Autres",
						weight: rest.reduce((sum, item) => sum + item.weight, 0),
						percent: rest.reduce((sum, item) => sum + item.percent, 0),
						color: OTHER_COLOR,
					},
				]
			: []),
	];
}
