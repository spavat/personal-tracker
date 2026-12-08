import type { Edition, EditionFormat, SaveEditionRequest, Work } from "@personal-tracker/shared/comic";

export type EditionFormData = {
	title: string;
	name: string;
	language: string;
	// an organization: the publisher read
	publisherId: string;
	format: EditionFormat | "";
	platform: string;
	translators: Array<{ entityId: string; creditedAs: string }>;
};

// a new edition gets the work's publisher
export function toEditionFormData(work: Work, edition?: Edition): EditionFormData {
	return {
		title: edition?.title ?? "",
		name: edition?.name ?? "",
		language: edition?.language ?? "fr",
		publisherId: (edition ? edition.publisher?.id : work.publisher?.id) ?? "",
		format: edition ? (edition.format ?? "") : "print",
		platform: edition?.platform ?? "",
		translators:
			edition?.translators.map(({ entityId, creditedAs }) => ({ entityId, creditedAs: creditedAs ?? "" })) ?? [],
	};
}

const textOrNull = (value: string) => value.trim() || null;

export function toSaveEdition(data: EditionFormData): SaveEditionRequest {
	return {
		title: textOrNull(data.title),
		name: textOrNull(data.name),
		language: data.language.trim(),
		publisherId: data.publisherId || null,
		format: data.format || null,
		platform: textOrNull(data.platform),
		// a row left without person is dropped
		translators: data.translators
			.filter(({ entityId }) => entityId)
			.map(({ entityId, creditedAs }) => ({ entityId, creditedAs: textOrNull(creditedAs) })),
	};
}
