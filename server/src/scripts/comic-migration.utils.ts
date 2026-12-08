// Mongo `reading_manga` documents -> the rows of the Postgres `comic` schema (ticket 02 of .scratch/comic).
// Pure: the script migrate-comic.ts writes the rows.
import { randomUUID } from "node:crypto";

export interface MongoReading {
	id: string;
	name: string;
	title?: string;
	language: string;
	origin: string;
	type: "volume" | "chapter";
	date: string;
	edition?: string;
	contextTags?: string[];
	created: string;
}
export interface MongoManga {
	id: string;
	title: string;
	titleEnglish?: string;
	author?: string[];
	art?: string[];
	scenario?: string[];
	type?: string | null;
	genres?: string[];
	status: "in-progress" | "complete" | "abandoned";
	links?: Array<{ name: string; url: string }>;
	readings: MongoReading[];
}

type Kind = "manga" | "comic" | "bd" | "webtoon";
type Demographic = "shonen" | "seinen" | "shojo" | "josei" | "kodomo";
type Format = "print" | "digital" | "scan";
export type Role = "author" | "writer" | "artist";

export interface WorkRow {
	id: string;
	kind: Kind;
	title: string;
	altTitle: string | null;
	demographic: Demographic | null;
	genres: string[];
	status: MongoManga["status"];
	// the URLs only: named after their site on display
	links: string[];
}
export interface EditionRow {
	id: string;
	workId: string;
	name: string | null;
	language: string;
	format: Format;
	platform: string | null;
	// the first reading's: the first edition of a work stays first
	createdAt: Date;
}
export interface ReadingRow {
	id: string;
	editionId: string;
	unit: "volume" | "chapter";
	number: string;
	title: string | null;
	date: string;
	tags: string[];
	createdAt: string;
}
// A work credit, by name: the script finds or creates the person entity
export interface CreditRow {
	workId: string;
	role: Role;
	name: string;
	order: number;
}

// Works that aren't manga (decided 2026-12-07)
const KIND_OVERRIDES: Record<string, Kind> = {
	"6ac9000c-69f7-4239-9c75-dc39593a6a2f": "comic", // Supergirl - Woman of Tomorrow
};

const ORIGINS: Record<string, { format: Format; platform: string | null }> = {
	Livre: { format: "print", platform: null },
	Digital: { format: "digital", platform: null },
	MangaPlus: { format: "digital", platform: "MangaPlus" },
	"Manga-Nova": { format: "digital", platform: "Manga-Nova" },
	Scantrad: { format: "scan", platform: "Scantrad" },
	Scans: { format: "scan", platform: null },
};

const DEMOGRAPHICS: Record<string, Demographic> = {
	Shonen: "shonen",
	Seinen: "seinen",
	Shojo: "shojo",
	Josei: "josei",
	Kodomo: "kodomo",
};

// Credited names not to migrate
const DROPPED_NAMES = new Set(["a"]);

const orNull = (value: string | undefined | null) => (value?.trim() ? value.trim() : null);

// " Makoto YUKIMURA" -> one name, "YOTSUBA Makoto / MIKUNI Mizuki" -> two
export function splitNames(names: string[] = []) {
	return names
		.flatMap((name) => name.split(" / "))
		.map((name) => name.trim())
		.filter((name) => name && !DROPPED_NAMES.has(name));
}

export function toComicRows(documents: MongoManga[], newId: () => string = randomUUID) {
	const works: WorkRow[] = [];
	const credits: CreditRow[] = [];
	const editions: EditionRow[] = [];
	const readings: ReadingRow[] = [];

	for (const manga of documents) {
		const kind = KIND_OVERRIDES[manga.id] ?? "manga";
		if (manga.type && kind === "manga" && !DEMOGRAPHICS[manga.type]) {
			throw new Error(`${manga.title}: unknown type ${manga.type}`);
		}
		works.push({
			id: manga.id,
			kind,
			title: manga.title.trim(),
			altTitle: orNull(manga.titleEnglish),
			demographic: kind === "manga" && manga.type ? DEMOGRAPHICS[manga.type] : null,
			genres: (manga.genres ?? []).map((genre) => genre.trim()).filter(Boolean),
			status: manga.status,
			links: (manga.links ?? []).map(({ url }) => url.trim()).filter(Boolean),
		});

		for (const [field, role] of [
			["author", "author"],
			["scenario", "writer"],
			["art", "artist"],
		] as const) {
			splitNames(manga[field]).forEach((name, order) => credits.push({ workId: manga.id, role, name, order }));
		}

		// one edition per distinct (language, origin, edition text), in the order of the first reading
		const editionOf = new Map<string, EditionRow>();
		const byCreated = manga.readings.toSorted((a, b) => a.created.localeCompare(b.created));
		for (const reading of byCreated) {
			const origin = ORIGINS[reading.origin];
			if (!origin) throw new Error(`${manga.title}: unknown origin ${reading.origin}`);
			const name = orNull(reading.edition);
			const key = JSON.stringify([reading.language, reading.origin, name]);
			let edition = editionOf.get(key);
			if (!edition) {
				edition = {
					id: newId(),
					workId: manga.id,
					name,
					language: reading.language,
					...origin,
					// a wall-clock time: read as UTC, as Drizzle writes a `timestamp` column
					createdAt: new Date(`${reading.created}Z`),
				};
				editionOf.set(key, edition);
				editions.push(edition);
			}
			readings.push({
				id: reading.id,
				editionId: edition.id,
				unit: reading.type,
				number: reading.name.trim(),
				title: orNull(reading.title),
				date: reading.date,
				tags: (reading.contextTags ?? []).map((tag) => tag.trim()).filter(Boolean),
				createdAt: reading.created,
			});
		}
	}
	return { works, credits, editions, readings };
}
