import { expect, SEED, test } from "../../fixtures";

const { onePiece } = SEED.comic;
const UNKNOWN = "00000000-0000-4000-8000-000000000000";
const WORK = `/comic/work/${onePiece.id}`;

// Opened from a stale or typed URL: the modal says so instead of showing an empty form
const CASES: Array<[string, string]> = [
	[`/comic/list/${UNKNOWN}/edit?returnTo=/comic/list`, "Œuvre introuvable"],
	[`${WORK}/edition/${UNKNOWN}/edit?returnTo=${WORK}`, "Édition introuvable"],
	[`${WORK}/edition/${UNKNOWN}/delete?returnTo=${WORK}`, "Édition introuvable"],
	[`${WORK}/reading/${UNKNOWN}/edit?returnTo=${WORK}`, "Lecture introuvable"],
	[`${WORK}/reading/${UNKNOWN}/delete?returnTo=${WORK}`, "Lecture introuvable"],
];

test.describe("Comic - Unknown items", () => {
	for (const [url, message] of CASES) {
		test(`${url} shows ${message}`, async ({ page }) => {
			await page.goto(url);
			await expect(page.getByRole("dialog", { name: "Erreur" })).toContainText(message);
		});
	}
});
