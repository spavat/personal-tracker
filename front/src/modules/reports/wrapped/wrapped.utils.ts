// in code: the PNG export drops ::first-letter
export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// "2 660 h", "45 min" under an hour
export const formatTime = (minutes: number) =>
	minutes < 60 ? `${minutes} min` : `${Math.round(minutes / 60).toLocaleString("fr-FR")} h`;
