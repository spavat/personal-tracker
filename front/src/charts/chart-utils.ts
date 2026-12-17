export const BAR_COLOR = "#5c5a86";
export const BAR_HIGHLIGHT_COLOR = "#f2b84b";
export const GRID_COLOR = "#444";
export const HOVER_CURSOR = { fill: "#ffffff10" };

export const TOOLTIP_STYLE = { background: "#1e1e1e", border: "1px solid #444", borderRadius: 4 };

// Duration ticks (in minutes) on round hour counts, at most 6 of them, the last one past max
export function hourTicks(max: number) {
	const stepHours = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((s) => max / (s * 60) <= 5) ?? 2000;
	const step = stepHours * 60;
	return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

export const formatHours = (minutes: number) => `${Math.round(minutes / 60)}h`;
