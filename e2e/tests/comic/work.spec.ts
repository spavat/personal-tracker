import type { Page } from "@playwright/test";

import { expect, pickEntity, resetDb, SEED, test } from "../../fixtures";

const { onePiece, frieren } = SEED.comic;

function readingRows(page: Page) {
	return page.locator("table.readings tbody tr");
}

function editionLabels(page: Page) {
	return page.locator(".editions li b");
}

function edition(page: Page, label: string) {
	return page.locator(".editions li").filter({ has: page.getByText(label, { exact: true }) });
}

async function openEditModal(page: Page, work: { id: string; title: string }) {
	await page.goto(`/comic/work/${work.id}`);
	await page.getByRole("button", { name: "Modifier l'œuvre" }).click();
	const dialog = page.getByRole("dialog", { name: "Modifier l'œuvre" });
	await expect(dialog).toBeVisible();
	return dialog;
}

test.describe("Comic - Details", () => {
	test.afterEach(resetDb);

	test("a contributor links to its entity page, which lists its works by role", async ({ page }) => {
		await page.goto(`/comic/work/${frieren.id}`);
		await page.locator(".details .general").getByRole("link", { name: "Tsukasa ABE" }).click();
		await expect(page).toHaveURL(/\/entities\/[0-9a-f-]{36}$/);

		const section = page.locator("section.comic");
		await expect(section.getByRole("heading", { name: "BD & Manga" })).toBeVisible();
		await expect(section.getByRole("heading", { level: 3 })).toHaveText(["Dessin"]);
		await expect(section.locator(".card_item .title")).toHaveText([frieren.title]);
		await expect(page.getByText("1 BD / manga")).toBeVisible();

		// the list's cards link the contributors too
		await page.goto("/comic/list");
		await page.getByRole("link", { name: "Eiichirô ODA" }).first().click();
		await expect(page.locator("section.comic .card_item .title")).toHaveText([onePiece.title]);
	});

	test("details page shows the contributors by role, kind and genres", async ({ page }) => {
		await page.goto(`/comic/work/${frieren.id}`);
		await expect(page.getByRole("heading", { name: frieren.title })).toBeVisible();

		const general = page.locator(".details .general");
		await expect(general.locator(".badge")).toHaveText(["Manga", "Shōnen"]);
		await expect(general).toContainText("Scénario : Kanehito YAMADA");
		await expect(general).toContainText("Dessin : Tsukasa ABE");
		await expect(general).toContainText("Genres : aventure, fantastique");
		await expect(general).not.toContainText("Auteur·ice");
		await expect(readingRows(page)).toHaveCount(1);
	});

	test("details page shows the editions and the readings, newest first", async ({ page }) => {
		await page.goto(`/comic/work/${onePiece.id}`);
		await expect(page.locator(".details .general")).toContainText("Auteur·ice : Eiichirô ODA");

		await expect(editionLabels(page)).toHaveText(["français · Numérique"]);
		await expect(readingRows(page).locator("td:nth-child(3)")).toHaveText([
			"T06",
			"T05",
			"T04",
			"T03",
			"T02",
			"T01",
		]);
		await expect(readingRows(page).first().locator("td")).toHaveText([
			"1",
			"mar. 12/05/26",
			"T06",
			"français · Numérique",
			"",
		]);
	});

	test("edit the work", async ({ page }) => {
		const dialog = await openEditModal(page, frieren);
		await expect(dialog.getByRole("textbox", { name: "Titre *", exact: true })).toHaveValue(frieren.title);
		await expect(dialog.getByRole("combobox", { name: "Rôle 2" })).toHaveValue("artist");
		await expect(dialog.getByRole("textbox", { name: "Auteur·ice 2", exact: true })).toHaveValue("Tsukasa ABE");
		await expect(dialog.locator('input[name="genres.1.value"]')).toHaveValue("fantastique");

		await dialog.getByRole("textbox", { name: "Titre *", exact: true }).fill("Sousou no Frieren");
		await dialog.getByRole("textbox", { name: "Autre titre" }).fill("Frieren: Beyond Journey's End");
		// Remove the "aventure" genre
		await dialog.locator(".badge-edit").first().getByText("✕").click();
		await dialog.getByRole("button", { name: "Ajouter un·e auteur·ice" }).click();
		await dialog.getByRole("combobox", { name: "Rôle 3" }).selectOption("Couleurs");
		await pickEntity(dialog, "Auteur·ice 3", "Someone");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		await expect(page.getByRole("heading", { name: "Sousou no Frieren" })).toBeVisible();
		await expect(page.getByText("Frieren: Beyond Journey's End")).toBeVisible();
		const general = page.locator(".details .general");
		await expect(general).toContainText("Couleurs : Someone");
		await expect(general).toContainText("Genres : fantastique");
		await expect(general).toContainText("Dessin : Tsukasa ABE");
	});

	test("set the cover from a URL, then remove it", async ({ page }) => {
		let dialog = await openEditModal(page, onePiece);
		// answered by the fetch mock of the e2e server
		await dialog
			.getByRole("textbox", { name: "URL de la couverture" })
			.fill("https://images.example.com/book-cover.svg");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();
		await expect(dialog).not.toBeVisible();

		const cover = page.getByRole("img", { name: `Couverture de ${onePiece.title}` });
		await expect(cover).toHaveAttribute("src", /\/images\/comic\/work\/[0-9a-f-]+\?v=[0-9a-f]+$/);
		// the cover is served by the images proxy
		await expect.poll(() => cover.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
		// and shown on the card of the history
		await page.goto("/comic/history/2026");
		await expect(page.locator(".card_item", { hasText: onePiece.title }).locator("img.card-cover")).toBeVisible();

		dialog = await openEditModal(page, onePiece);
		await expect(dialog.getByRole("img", { name: "Couverture" })).toBeVisible();
		await dialog.getByRole("button", { name: "Retirer la couverture" }).click();
		await dialog.getByRole("button", { name: "Enregistrer" }).click();
		await expect(dialog).not.toBeVisible();
		await expect(cover).toHaveCount(0);
	});

	test("cancel the edit", async ({ page }) => {
		const dialog = await openEditModal(page, frieren);
		await dialog.getByRole("textbox", { name: "Titre *", exact: true }).fill("Should not be saved");
		await dialog.getByRole("button", { name: "Annuler" }).click();

		await expect(dialog).not.toBeVisible();
		await page.reload();
		await expect(page.getByRole("heading", { name: frieren.title })).toBeVisible();
	});

	test("search a work with ctrl+shift+f", async ({ page }) => {
		await page.goto(`/comic/work/${onePiece.id}`);
		await expect(page.getByRole("heading", { name: onePiece.title })).toBeVisible();

		await page.keyboard.press("Control+Shift+F");
		const search = page.getByPlaceholder("Recherche");
		await expect(search).toBeFocused();
		await search.fill("frie");
		await expect(page.locator(".search .result-item")).toHaveCount(1);
		await page.keyboard.press("Enter");

		await expect(page).toHaveURL(`/comic/work/${frieren.id}`);
		await expect(page.getByRole("heading", { name: frieren.title })).toBeVisible();
	});
});

test.describe("Comic - Editions", () => {
	test.afterEach(resetDb);

	test("add an edition: the work's publisher by default, a translator, then a reading on it", async ({ page }) => {
		const workDialog = await openEditModal(page, onePiece);
		await pickEntity(workDialog, "Éditeur original", "Shūeisha");
		await workDialog.getByRole("button", { name: "Enregistrer" }).click();
		await expect(workDialog).not.toBeVisible();

		await page.getByRole("button", { name: "Ajouter une édition" }).click();
		const dialog = page.getByRole("dialog", { name: "Ajouter une édition" });
		await expect(dialog.getByRole("textbox", { name: "Éditeur", exact: true })).toHaveValue("Shūeisha");
		await pickEntity(dialog, "Éditeur", "Glénat");
		await dialog.getByRole("textbox", { name: "Nom de l'édition" }).fill("Perfect Edition");
		await dialog.getByRole("combobox", { name: "Format" }).selectOption("Papier");
		await dialog.getByRole("button", { name: "Ajouter un·e traducteur·ice" }).click();
		await pickEntity(dialog, "Traducteur·ice 1", "Sylvain Chollet");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();
		await expect(dialog).not.toBeVisible();

		await expect(edition(page, "Perfect Edition · français · Glénat · Papier")).toContainText(
			"(traduction : Sylvain Chollet)",
		);

		// a new reading follows the last one: its edition by default
		await page.getByRole("button", { name: "Ajouter une lecture" }).click();
		const readingDialog = page.getByRole("dialog", { name: "Ajouter lecture" });
		await expect(readingDialog.getByRole("textbox", { name: "Numéro" })).toHaveValue("07");
		await readingDialog
			.getByRole("combobox", { name: "Édition" })
			.selectOption("Perfect Edition · français · Glénat · Papier");
		await readingDialog.getByRole("textbox", { name: "Numéro" }).fill("01");
		await readingDialog.getByRole("button", { name: "Enregistrer" }).click();
		await expect(readingDialog).not.toBeVisible();

		// one table, the latest first, the edition in its own column
		const rows = page.locator("table.readings tbody tr");
		await expect(rows).toHaveCount(7);
		await expect(rows.first().locator("td").nth(2)).toHaveText("T01");
		await expect(rows.first().locator("td").nth(3)).toHaveText("Perfect Edition · français · Glénat · Papier");

		// grouped by edition: a header row per edition, its readings below
		await page.getByRole("checkbox", { name: "Grouper par édition" }).check();
		await expect(page.locator("tr.edition-group")).toHaveText([
			"français · Numérique (6)",
			"Perfect Edition · français · Glénat · Papier (1)",
		]);
		await expect(rows.locator("td:nth-child(3)")).toHaveText(["T06", "T05", "T04", "T03", "T02", "T01", "T01"]);
	});

	test("edit an edition", async ({ page }) => {
		await page.goto(`/comic/work/${onePiece.id}`);
		await page.getByRole("button", { name: "Modifier l'édition" }).click();
		const dialog = page.getByRole("dialog", { name: "Modifier l'édition" });
		await expect(dialog.getByRole("textbox", { name: "Langue" })).toHaveValue("fr");
		await expect(dialog.getByRole("combobox", { name: "Format" })).toHaveValue("digital");

		await dialog.getByRole("textbox", { name: "Plateforme" }).fill("MangaPlus");
		await dialog.getByRole("textbox", { name: "Langue" }).fill("en");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		await expect(editionLabels(page)).toHaveText(["anglais · Numérique · MangaPlus"]);
	});

	test("an edition with readings can't be deleted, an empty one can", async ({ page }) => {
		await page.goto(`/comic/work/${onePiece.id}`);
		await page.getByRole("button", { name: "Supprimer l'édition" }).click();
		const dialog = page.getByRole("dialog", { name: "Supprimer l'édition" });
		await expect(dialog).toContainText("Cette édition a des lectures : supprimez-les d'abord.");
		await expect(dialog.getByRole("button", { name: "Supprimer" })).toBeDisabled();
		await dialog.getByRole("button", { name: "Annuler" }).click();

		await page.getByRole("button", { name: "Ajouter une édition" }).click();
		const addDialog = page.getByRole("dialog", { name: "Ajouter une édition" });
		await addDialog.getByRole("textbox", { name: "Langue" }).fill("ja");
		await addDialog.getByRole("button", { name: "Enregistrer" }).click();
		await expect(editionLabels(page)).toHaveText(["français · Numérique", "japonais · Papier"]);

		await edition(page, "japonais · Papier").getByRole("button", { name: "Supprimer l'édition" }).click();
		await expect(dialog).toContainText("Êtes-vous sûr de vouloir supprimer l'édition japonais · Papier ?");
		await dialog.getByRole("button", { name: "Supprimer" }).click();
		await expect(dialog).not.toBeVisible();
		await expect(editionLabels(page)).toHaveText(["français · Numérique"]);
	});
});
