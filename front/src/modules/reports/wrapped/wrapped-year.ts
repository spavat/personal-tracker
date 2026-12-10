// The year the wrapped opens on, the only one a visitor sees: in January, the year just ended
export function wrappedYear() {
	const today = Temporal.Now.plainDateISO();
	return String(today.month === 1 ? today.year - 1 : today.year);
}
