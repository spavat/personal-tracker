export type Column = { key: string; label: string; value: number };

// Columns side by side (the months, the release years…), sized against the highest one, which is highlighted
export default function ColumnBars({ title, columns }: { title: string; columns: Column[] }) {
	const max = Math.max(0, ...columns.map(({ value }) => value));
	const highest = columns.findIndex(({ value }) => value === max);

	return (
		<section className="months">
			<h3>{title}</h3>
			<div className="month-bars">
				{columns.map((column, index) => (
					<div key={column.key} className="month">
						<span className="month-track">
							{/* nothing for 0: the min height of a bar tells a small value from none */}
							{column.value > 0 && (
								<span
									className={index === highest ? "month-bar busiest" : "month-bar"}
									style={{ height: `${(column.value / max) * 100}%` }}
								/>
							)}
						</span>
						<span className="month-label">{column.label}</span>
					</div>
				))}
			</div>
		</section>
	);
}
