import type {
	ComicKind,
	ComicStatus,
	ContributorRole,
	Demographic,
	EditionFormat,
	SaveEditionRequest,
	SaveWorkRequest,
	Work,
} from "@personal-tracker/shared/comic";

import { ContributorRoleSchema } from "@personal-tracker/shared/comic";

import type { CreditRole } from "../../../components/entities/CreditRows";

import { ROLE_LABELS } from "../utils";

export type WorkFormData = {
	kind: ComicKind;
	title: string;
	altTitle: string;
	// kept for a manga only
	demographic: Demographic | "";
	genres: Array<{ value: string }>;
	status: ComicStatus;
	// an organization: the original publisher
	publisherId: string;
	contributors: Array<{ role: ContributorRole; entityId: string; creditedAs: string }>;
	links: Array<{ value: string }>;
	// the server's URL (unchanged), an image URL or a data URI (new), empty (no cover)
	cover: string;
	// a new work only: its first edition, none without a language
	edition: { language: string; publisherId: string; format: EditionFormat | "" };
};

export const COMIC_CREDIT_ROLES: Array<CreditRole> = ContributorRoleSchema.options.map((value) => ({
	value,
	label: ROLE_LABELS[value],
}));

export function toWorkFormData(work?: Work): WorkFormData {
	return {
		kind: work?.kind ?? "manga",
		title: work?.title ?? "",
		altTitle: work?.altTitle ?? "",
		demographic: work?.demographic ?? "",
		genres: work?.genres.map((value) => ({ value })) ?? [],
		status: work?.status ?? "in-progress",
		publisherId: work?.publisher?.id ?? "",
		contributors: work?.contributors.map(({ role, entityId, creditedAs }) => ({
			role,
			entityId,
			creditedAs: creditedAs ?? "",
		})) ?? [{ role: "author", entityId: "", creditedAs: "" }],
		links: (work?.links ?? []).map((value) => ({ value })),
		cover: work?.cover ?? "",
		edition: { language: "fr", publisherId: "", format: "print" },
	};
}

const textOrNull = (value: string) => value.trim() || null;

export function toSaveWork(data: WorkFormData): SaveWorkRequest {
	return {
		kind: data.kind,
		title: data.title.trim(),
		altTitle: textOrNull(data.altTitle),
		demographic: (data.kind === "manga" && data.demographic) || null,
		genres: data.genres.map(({ value }) => value),
		status: data.status,
		publisherId: data.publisherId || null,
		// a row left without person is dropped
		contributors: data.contributors
			.filter(({ entityId }) => entityId)
			.map(({ role, entityId, creditedAs }) => ({ role, entityId, creditedAs: textOrNull(creditedAs) })),
		links: data.links.map(({ value }) => value.trim()).filter(Boolean),
		cover: textOrNull(data.cover),
	};
}

export function toFirstEdition({ edition }: WorkFormData): SaveEditionRequest | null {
	if (!edition.language.trim()) {
		return null;
	}
	return {
		title: null,
		name: null,
		language: edition.language.trim(),
		publisherId: edition.publisherId || null,
		format: edition.format || null,
		platform: null,
		translators: [],
	};
}
