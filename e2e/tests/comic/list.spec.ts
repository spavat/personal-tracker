import type { Page } from "@playwright/test";

import { expect, pickEntity, resetDb, SEED, test } from "../../fixtures";

const { onePiece, tomie, frieren } = SEED.comic;

function workRows(page: Page) {
	return page.locator("table.works tbody tr");
}

// Third column holds the work title
function workTitles(page: Page) {
	return workRows(page).locator("td:nth-child(3)");
}

async function openAddModal(page: Page) {
	await page.goto("/comic/list");
	await page.getByRole("button", { name: "Ajouter une œuvre" }).click();
	const dialog = page.getByRole("dialog", { name: "Ajouter une œuvre" });
	await expect(dialog).toBeVisible();
	return dialog;
}

test.describe("Comic - List", () => {
	test.afterEach(resetDb);

	test("list shows the 3 seeded works", async ({ page }) => {
		await page.goto("/comic/list");
		await expect(workRows(page)).toHaveCount(3);

		const onePieceRow = workRows(page).filter({ hasText: onePiece.title });
		await expect(onePieceRow.locator("td")).toHaveText([
			"2",
			"",
			onePiece.title,
			"Eiichirô ODA",
			"Manga",
			"Shōnen",
			"",
			"10/05/26",
			"12/05/26",
			"",
		]);

		await expect(workRows(page).filter({ hasText: tomie.title }).locator(".fa-circle-check")).toBeVisible();

		const frierenRow = workRows(page).filter({ hasText: frieren.title });
		await expect(frierenRow).toContainText("Tsukasa ABE");
		await expect(frierenRow).toContainText("Kanehito YAMADA");
	});

	test("sort by title", async ({ page }) => {
		await page.goto("/comic/list");
		await expect(workTitles(page)).toHaveText([frieren.title, onePiece.title, tomie.title]);

		const header = page.getByRole("columnheader", { name: "Titre" });
		await expect(header.locator(".fa-sort-up")).toBeVisible();

		await header.getByText("Titre").click();
		await expect(header.locator(".fa-sort-down")).toBeVisible();
		await expect(workTitles(page)).toHaveText([tomie.title, onePiece.title, frieren.title]);

		await header.getByText("Titre").click();
		await expect(header.locator(".fa-sort-up")).toBeVisible();
		await expect(workTitles(page)).toHaveText([frieren.title, onePiece.title, tomie.title]);
	});

	test("sort by last reading date", async ({ page }) => {
		await page.goto("/comic/list");
		await page.getByRole("columnheader", { name: "Dernière" }).getByText("Dernière").click();
		await expect(workTitles(page)).toHaveText([tomie.title, onePiece.title, frieren.title]);
	});

	test("click a work opens its details", async ({ page }) => {
		await page.goto("/comic/list");
		await page.getByRole("link", { name: tomie.title }).click();
		await expect(page).toHaveURL(`/comic/work/${tomie.id}`);
		await expect(page.getByRole("heading", { name: tomie.title })).toBeVisible();
	});

	test("add a new manga", async ({ page }) => {
		const dialog = await openAddModal(page);

		await dialog.getByRole("textbox", { name: "Titre *", exact: true }).fill("Dragon Ball");
		await dialog.getByRole("textbox", { name: "Autre titre" }).fill("Dragon Ball EN");
		await dialog.getByRole("combobox", { name: "Statut lecture" }).selectOption("Terminé");
		await dialog.getByRole("combobox", { name: "Démographie" }).selectOption("Seinen");
		// a first author row is there from the start
		await pickEntity(dialog, "Auteur·ice 1", "Akira TORIYAMA");
		await dialog.getByText("Ajouter un genre").click();
		await dialog.locator('input[name="genres.0.value"]').fill("action");
		await dialog.getByRole("button", { name: "Ajouter un lien" }).click();
		await dialog.getByRole("textbox", { name: "Lien 1" }).fill("https://example.com/dragon-ball");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		// Redirected to the page of the new work
		await expect(page.getByRole("heading", { name: "Dragon Ball", exact: true })).toBeVisible();
		const general = page.locator(".details .general");
		await expect(page.getByText("Dragon Ball EN")).toBeVisible();
		await expect(general.locator(".badge")).toHaveText(["Manga", "Seinen"]);
		await expect(general).toContainText("Auteur·ice : Akira TORIYAMA");
		await expect(general).toContainText("Genres : action");
		// named after its site
		await expect(general.getByRole("link", { name: "example.com" })).toHaveAttribute(
			"href",
			"https://example.com/dragon-ball",
		);
		// its first edition, from the form's defaults
		await expect(page.locator(".editions li b")).toHaveText(["français · Papier"]);

		await page.getByRole("link", { name: "Liste" }).click();
		await expect(workRows(page)).toHaveCount(4);
		const row = workRows(page).filter({ hasText: "Dragon Ball" });
		await expect(row.locator(".fa-circle-check")).toBeVisible();
		await expect(row.getByRole("link", { name: "example.com" })).toBeVisible();
	});

	test("add a BD: no demographic, filtered by kind", async ({ page }) => {
		const dialog = await openAddModal(page);
		await dialog.getByRole("textbox", { name: "Titre *", exact: true }).fill("Blake et Mortimer");
		await expect(dialog.getByRole("combobox", { name: "Démographie" })).toBeVisible();
		await dialog.getByRole("combobox", { name: "Type" }).selectOption("BD");
		await expect(dialog.getByRole("combobox", { name: "Démographie" })).toHaveCount(0);
		await pickEntity(dialog, "Éditeur original", "Dargaud");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(page.getByRole("heading", { name: "Blake et Mortimer" })).toBeVisible();
		const general = page.locator(".details .general");
		await expect(general.locator(".badge")).toHaveText(["BD"]);
		await expect(general).toContainText("Éditeur original : Dargaud");

		await page.getByRole("link", { name: "Liste" }).click();
		await expect(workRows(page)).toHaveCount(4);
		await page.getByRole("combobox", { name: "Type" }).selectOption("BD");
		await expect(workTitles(page)).toHaveText(["Blake et Mortimer"]);
		await page.getByRole("combobox", { name: "Type" }).selectOption("Manga");
		await expect(workRows(page)).toHaveCount(3);
		await page.getByRole("combobox", { name: "Type" }).selectOption("Tous");
		await expect(workRows(page)).toHaveCount(4);
	});

	test("title is required", async ({ page }) => {
		const dialog = await openAddModal(page);
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog.getByText("Le titre est obligatoire")).toBeVisible();
		await expect(dialog).toBeVisible();
		await expect(page).toHaveURL("/comic/list");
		await dialog.getByRole("button", { name: "Annuler" }).click();
		await expect(workRows(page)).toHaveCount(3);
	});

	test("edit a work from the list", async ({ page }) => {
		await page.goto("/comic/list");
		await workRows(page).filter({ hasText: tomie.title }).getByRole("button", { name: "Modifier" }).click();
		const dialog = page.getByRole("dialog", { name: "Modifier l'œuvre" });
		await expect(dialog).toBeVisible();
		await expect(dialog.getByRole("textbox", { name: "Titre *", exact: true })).toHaveValue(tomie.title);
		await expect(dialog.getByRole("combobox", { name: "Démographie" })).toHaveValue("seinen");
		// an edited work keeps its editions: no first edition
		await expect(dialog.getByText("Première édition")).toHaveCount(0);

		await dialog.getByRole("combobox", { name: "Démographie" }).selectOption("Josei");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		await expect(page).toHaveURL("/comic/list");
		await expect(workRows(page).filter({ hasText: tomie.title }).locator("td").nth(5)).toHaveText("Josei");
	});

	test("cancel the add modal", async ({ page }) => {
		const dialog = await openAddModal(page);
		await dialog.getByRole("textbox", { name: "Titre *", exact: true }).fill("Cancelled Manga");
		await dialog.getByRole("button", { name: "Annuler" }).click();

		await expect(dialog).not.toBeVisible();
		await expect(workRows(page)).toHaveCount(3);
	});
});
