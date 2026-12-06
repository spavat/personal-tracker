import type { Segment } from "./SharesBar.utils";

// One line split in shares (widths from the weights), and its legend
export default function SharesBar({ title, segments }: { title: string; segments: Segment[] }) {
	return (
		<section className="shares">
			<h3>{title}</h3>
			<div className="shares-bar">
				{segments.map((segment) => (
					<span key={segment.name} style={{ flexGrow: segment.weight, background: segment.color }} />
				))}
			</div>
			<div className="shares-legend">
				{segments.map((segment) => (
					<span key={segment.name}>
						<span className="dot" style={{ background: segment.color }} />
						{segment.name} <b>{segment.percent} %</b>
					</span>
				))}
			</div>
		</section>
	);
}
