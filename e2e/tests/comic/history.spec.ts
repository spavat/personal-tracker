import type { Page } from "@playwright/test";

import { expect, resetDb, SEED, test } from "../../fixtures";

const { onePiece, tomie, frieren } = SEED.comic;
const currentYear = new Date().getFullYear();

function workCards(page: Page) {
	return page.locator(".comic .grid .card_item");
}

function workCard(page: Page, title: string) {
	return workCards(page).filter({ has: page.getByRole("link", { name: title, exact: true }) });
}

test.describe("Comic - History", () => {
	test.afterEach(resetDb);

	test("module root redirects to the current year history", async ({ page }) => {
		await page.goto("/comic");
		await expect(page).toHaveURL(`/comic/history/${currentYear}`);
		await expect(page.getByRole("heading", { name: `Année ${currentYear}` })).toBeVisible();
	});

	test("2026 shows the works grouped by month", async ({ page }) => {
		await page.goto("/comic/history/2026");
		await expect(page.locator(".comic h2")).toHaveText(["octobre 2026 (1)", "mai 2026 (1)"]);
		await expect(workCards(page)).toHaveCount(2);
		await expect(workCards(page).first()).toContainText(frieren.title);
	});

	test("card shows the kind and the readings of the year", async ({ page }) => {
		await page.goto("/comic/history/2026");
		const card = workCard(page, onePiece.title);
		await expect(card).toContainText("Eiichirô ODA");
		await expect(card.locator(".badge")).toHaveText(["Manga", "Shōnen"]);
		await expect(card).toContainText("📅 12/05/2026 ⚙️T06");
		await expect(card.locator("summary")).toHaveText("Lecture : 6 volumes");

		await card.locator("summary").click();
		await expect(card.locator(".monospace")).toHaveText([
			"10/05/2026: T01-03 (3)",
			"11/05/2026: T04-05 (2)",
			"12/05/2026: T06",
		]);
	});

	test("navigate between years", async ({ page }) => {
		await page.goto("/comic/history/2026");
		await expect(workCards(page)).toHaveCount(2);

		await page.getByRole("button", { name: "Go to previous" }).click();
		await expect(page.getByRole("heading", { name: "Année 2025" })).toBeVisible();
		await expect(workCards(page)).toHaveCount(1);
		await expect(workCard(page, tomie.title).locator(".fa-circle-check")).toBeVisible();

		await page.getByRole("button", { name: "Go to previous" }).click();
		await page.getByRole("button", { name: "Go to previous" }).click();
		await page.getByRole("button", { name: "Go to previous" }).click();
		await expect(page.getByRole("heading", { name: "Année 2022" })).toBeVisible();
		await expect(workCards(page)).toHaveCount(0);
		await expect(page.getByRole("button", { name: "Go to previous" })).toBeDisabled();
	});

	test("next year is disabled on the current year", async ({ page }) => {
		await page.goto(`/comic/history/${currentYear}`);
		await expect(page.getByRole("heading", { name: `Année ${currentYear}` })).toBeVisible();
		await expect(page.getByRole("button", { name: "Go to next" })).toBeDisabled();
	});

	test("click a work opens its details", async ({ page }) => {
		await page.goto("/comic/history/2026");
		await page.getByRole("link", { name: frieren.title }).click();
		await expect(page).toHaveURL(`/comic/work/${frieren.id}`);
		await expect(page.getByRole("heading", { name: frieren.title })).toBeVisible();
	});

	test("add a work from the history", async ({ page }) => {
		await page.goto("/comic/history/2026");
		await page.getByRole("button", { name: "Ajouter une œuvre" }).click();
		const dialog = page.getByRole("dialog", { name: "Ajouter une œuvre" });
		await expect(dialog).toBeVisible();
		await dialog.getByRole("textbox", { name: "Titre *", exact: true }).fill("History Manga");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(page.getByRole("heading", { name: "History Manga" })).toBeVisible();
	});

	test("submenu switches between history and list", async ({ page }) => {
		await page.goto("/comic/history/2026");
		await page.getByRole("link", { name: "Liste" }).click();
		await expect(page).toHaveURL("/comic/list");
		await expect(page.locator("table.works")).toBeVisible();

		await page.getByRole("link", { name: "Historique" }).click();
		await expect(page).toHaveURL(`/comic/history/${currentYear}`);
	});
});
