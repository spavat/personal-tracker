import { capitalize } from "./wrapped.utils";

const MAX_ROWS = 5;

// The first values, each with its share as a bar
export default function Ranking({ title, items }: { title: string; items: Array<{ name: string; percent: number }> }) {
	return (
		<section className="distribution">
			<h3>{title}</h3>
			{items.slice(0, MAX_ROWS).map((item) => (
				<div key={item.name} className="bar-row">
					<span className="bar-label">{capitalize(item.name)}</span>
					<span className="bar">
						<span className="bar-fill" style={{ width: `${item.percent}%` }} />
					</span>
					<span className="bar-value">{item.percent} %</span>
				</div>
			))}
		</section>
	);
}
