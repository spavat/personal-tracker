import type { Locator, Page } from "@playwright/test";

import { expect, resetDb, SEED, test } from "../../fixtures";

const { onePiece, tomie, frieren } = SEED.comic;

// the picker of a row (components/form/SearchSelect): no creation, only existing works or series
async function pick(dialog: Locator, label: string, title: string) {
	const input = dialog.getByRole("textbox", { name: label, exact: true });
	await input.fill(title.slice(0, 4));
	await dialog.page().locator(".search-select-item").getByText(title, { exact: true }).click();
	await expect(input).toHaveValue(title);
}

// a series of these works, from the series list; ends on its page
async function createSeries(page: Page, title: string, works: string[]) {
	await page.goto("/comic/series");
	await page.getByRole("button", { name: "Ajouter une série" }).click();
	const dialog = page.getByRole("dialog", { name: "Ajouter une série" });
	await dialog.getByRole("textbox", { name: "Titre" }).fill(title);
	for (const [i, work] of works.entries()) {
		await dialog.getByRole("button", { name: "Ajouter une œuvre" }).click();
		await pick(dialog, `Œuvre ${i + 1}`, work);
	}
	await dialog.getByRole("button", { name: "Enregistrer" }).click();
	await expect(page.getByRole("heading", { name: title, level: 2 })).toBeVisible();
	return page.url().split("/").pop() as string;
}

async function openEdit(page: Page, title: string) {
	await page.getByRole("heading", { name: title, level: 2 }).getByRole("button", { name: "Modifier" }).click();
	return page.getByRole("dialog", { name: "Modifier la série" });
}

const readingOrders = (scope: Page | Locator) => scope.locator(".card_item .reading-order");

test.describe("Comic - Series", () => {
	test.afterEach(resetDb);

	test("create a series: its works in order, with their label, in the list", async ({ page }) => {
		await createSeries(page, "Mangas", [onePiece.title, tomie.title]);
		await expect(page).toHaveURL(/\/comic\/series\/[0-9a-f-]+$/);
		const cards = page.locator(".details .grid .card_item");
		await expect(cards.locator(".series-label")).toHaveText(["1", "2"]);
		await expect(cards.locator(".title")).toHaveText([onePiece.title, tomie.title]);
		await expect(page.getByText("2 œuvres")).toBeVisible();

		await page.locator(".menu").getByRole("link", { name: "Séries" }).click();
		await expect(page.locator("table.series tbody tr").locator("td")).toHaveText(["1", "Mangas", "2"]);
	});

	test("edit: a sub-series numbered in reading order, shown on the work page", async ({ page }) => {
		await createSeries(page, "Shōnen", [onePiece.title, frieren.title]);
		await createSeries(page, "Mangas", [tomie.title]);
		const dialog = await openEdit(page, "Mangas");
		await dialog.getByRole("button", { name: "Ajouter une série" }).click();
		await pick(dialog, "Série 2", "Shōnen");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();
		await expect(dialog).not.toBeVisible();

		const sub = page.locator(".sub-series");
		await expect(sub.getByRole("heading")).toHaveText("2Shōnen");
		await expect(readingOrders(page)).toHaveText(["#1", "#2", "#3"]);

		await page.goto(`/comic/work/${frieren.id}`);
		await expect(page.locator(".details .general")).toContainText("Série : Mangas › Shōnen #2");
		await page.locator(".details .general").getByRole("link", { name: "Shōnen" }).click();
		await expect(page.getByText("Dans : Mangas")).toBeVisible();
	});

	test("no cycle offered: a series can't hold a series holding it", async ({ page }) => {
		const shonenId = await createSeries(page, "Shōnen", [onePiece.title]);
		await createSeries(page, "Mangas", []);
		let dialog = await openEdit(page, "Mangas");
		await dialog.getByRole("button", { name: "Ajouter une série" }).click();
		await pick(dialog, "Série 1", "Shōnen");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();
		await expect(dialog).not.toBeVisible();

		await page.goto(`/comic/series/${shonenId}`);
		dialog = await openEdit(page, "Shōnen");
		await dialog.getByRole("button", { name: "Ajouter une série" }).click();
		await dialog.getByRole("textbox", { name: "Série 2", exact: true }).fill("");
		await expect(page.locator(".search-select-results")).toContainText("Aucune série");
	});

	test("delete a series: its works stay", async ({ page }) => {
		await createSeries(page, "Mangas", [onePiece.title]);
		await page.getByRole("heading", { name: "Mangas" }).getByRole("button", { name: "Supprimer" }).click();
		await page
			.getByRole("dialog", { name: "Supprimer la série" })
			.getByRole("button", { name: "Supprimer" })
			.click();

		await expect(page).toHaveURL("/comic/series");
		await expect(page.locator("table.series tbody tr")).toHaveCount(0);
		await page.goto(`/comic/work/${onePiece.id}`);
		await expect(page.getByRole("heading", { name: onePiece.title })).toBeVisible();
		await expect(page.locator(".details .general")).not.toContainText("Série");
	});
});
