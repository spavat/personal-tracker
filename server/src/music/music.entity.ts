export interface StatsDuration {
	key: string;
	name: string;
	duration: number;
	details: Record<string, any>;
}

export function getDaysBetween(from: string, to: string) {
	const fromDate = Temporal.PlainDate.from(from);
	const toDate = Temporal.PlainDate.from(to);

	return Math.abs(fromDate.until(toDate).days + 1);
}

interface HasDuration {
	duration: number;
}
interface HasKey {
	key: string;
}
export function sortByDuration(a: HasDuration, b: HasDuration) {
	return b.duration - a.duration;
}
export function sortByKey(a: HasKey, b: HasKey) {
	return a.key.localeCompare(b.key);
}

export function getDaysForAverageCount(from: string, to: string): number {
	const fromDate = Temporal.PlainDate.from(from);
	const toDate = Temporal.PlainDate.from(to);
	const today = Temporal.Now.plainDateISO();

	const isTodayBetween =
		Temporal.PlainDate.compare(today, fromDate) >= 0 && Temporal.PlainDate.compare(today, toDate) <= 0;

	if (isTodayBetween) {
		return fromDate.until(today).days + 1;
	} else {
		return fromDate.until(toDate).days + 1;
	}
}

// An album as an entity merge compares it: its artists' ids (any order) and its oldest listening
export interface AlbumIdentity {
	id: string;
	title: string;
	artistIds: string[];
	firstListening: string;
}

// The albums that are the same one: the same title (case ignored) by the same artists. In each group the album first
// listened to is kept, the others go into it. Only the groups of several albums.
export function findDuplicateAlbums(albums: AlbumIdentity[]): Array<{ keepId: string; removeIds: string[] }> {
	const groups = new Map<string, AlbumIdentity[]>();
	for (const album of albums) {
		const key = `${album.title.toLowerCase()}\n${[...album.artistIds].sort().join(",")}`;
		groups.set(key, [...(groups.get(key) ?? []), album]);
	}
	return [...groups.values()]
		.filter((group) => group.length > 1)
		.map((group) => {
			const [keep, ...others] = group.toSorted(
				(a, b) => a.firstListening.localeCompare(b.firstListening) || a.id.localeCompare(b.id),
			);
			return { keepId: keep.id, removeIds: others.map(({ id }) => id) };
		});
}
