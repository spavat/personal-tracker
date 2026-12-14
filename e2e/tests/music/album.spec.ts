import type { Page } from "@playwright/test";

import { expect, resetDb, SEED, test } from "../../fixtures";

const { okComputer, kidA } = SEED.music;

async function openAlbum(page: Page, url: string, title: string) {
	await page.goto(url);
	await page.getByRole("link", { name: title, exact: true }).first().click();
	await expect(page).toHaveURL(/\/music\/album\/[0-9a-f-]+$/);
	await expect(page.getByRole("heading", { name: title, level: 2 })).toBeVisible();
}

const listeningRows = (page: Page) => page.locator("table.listenings tbody tr");

test.describe("Music - Album", () => {
	test.afterEach(resetDb);

	test("open an album from the list: its fields and its listenings", async ({ page }) => {
		await openAlbum(page, "/music/list/2026-10", okComputer.album);
		const presentation = page.locator(".presentation");
		await expect(presentation).toContainText("Artiste : Radiohead");
		await expect(presentation).toContainText("Sortie : 1997");
		await expect(presentation).toContainText("Durée : 53min");
		await expect(presentation).toContainText("Genre : Rock");
		await expect(presentation).toContainText("2 écoutes");
		await expect(listeningRows(page)).toHaveCount(2);
		await expect(listeningRows(page).first()).toContainText("20/10/26");
		await expect(listeningRows(page).first()).toContainText("train");
		await expect(listeningRows(page).nth(1)).toContainText("01/09/26");
	});

	test("open an album from the history", async ({ page }) => {
		await openAlbum(page, "/music/history/2026-10", okComputer.album);
		await expect(listeningRows(page)).toHaveCount(2);
	});

	test("edit an album from its page", async ({ page }) => {
		await openAlbum(page, "/music/list/2026-10", okComputer.album);
		await page.locator(".presentation").getByRole("button", { name: "Modifier" }).click();
		const dialog = page.getByRole("dialog", { name: "Modifier l'album" });
		await dialog.getByLabel("Titre").fill("OK Computer OKNOTOK");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		await expect(page.getByRole("heading", { name: "OK Computer OKNOTOK", level: 2 })).toBeVisible();
		await expect(page).toHaveURL(/\/music\/album\/[0-9a-f-]+$/);
	});

	test("link an album to another: shown on its page", async ({ page }) => {
		await openAlbum(page, "/music/list/2026-10", okComputer.album);
		await page.locator(".presentation").getByRole("button", { name: "Modifier" }).click();
		const edit = page.getByRole("dialog", { name: "Modifier l'album" });
		await edit.getByRole("button", { name: "Ajouter un lien" }).click();
		await edit.getByRole("combobox", { name: "Lien 1 : type" }).selectOption("album");
		await edit.getByRole("textbox", { name: "Lien 1", exact: true }).fill("Kid A");
		await page.locator(".search-select-item", { hasText: "Kid A" }).click();
		await edit.getByRole("combobox", { name: "Lien 1 : relation" }).fill("suivi de");
		await edit.getByRole("button", { name: "Enregistrer" }).click();
		await expect(edit).not.toBeVisible();

		await expect(page.locator(".node-links")).toContainText("suivi de");
		await expect(page.locator(".node-links")).toContainText("Kid A (Radiohead)");
		await page.locator(".node-links").getByRole("link", { name: "Kid A" }).click();
		await expect(page.getByRole("heading", { name: "Kid A", level: 2 })).toBeVisible();
	});

	test("edit a listening from the album page", async ({ page }) => {
		await openAlbum(page, "/music/list/2026-10", okComputer.album);
		await listeningRows(page).first().getByRole("button", { name: "Modifier" }).click();
		const dialog = page.getByRole("dialog", { name: "Modifier l'écoute" });
		await dialog.getByLabel("Date d'écoute").fill("2026-10-21");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		await expect(listeningRows(page).first()).toContainText("21/10/26");
	});

	test("delete a listening from the album page: the album stays", async ({ page }) => {
		await openAlbum(page, "/music/list/2026-10", okComputer.album);
		await listeningRows(page).nth(1).getByRole("button", { name: "Supprimer" }).click();
		const dialog = page.getByRole("dialog", { name: "Supprimer une écoute" });
		await dialog.getByRole("button", { name: "Supprimer" }).click();

		await expect(dialog).not.toBeVisible();
		await expect(listeningRows(page)).toHaveCount(1);
		await expect(page.locator(".presentation")).toContainText("1 écoute");
	});

	test("delete the last listening of an album: back to the list of its month", async ({ page }) => {
		await openAlbum(page, "/music/list/2026-09", kidA.album);
		await listeningRows(page).getByRole("button", { name: "Supprimer" }).click();
		const dialog = page.getByRole("dialog", { name: "Supprimer une écoute" });
		await dialog.getByRole("button", { name: "Supprimer" }).click();

		await expect(page).toHaveURL("/music/list/2026-09");
		await expect(page.locator("table.listenings tbody tr", { hasText: kidA.album })).toHaveCount(0);
	});

	test("open an artist from the list and the history", async ({ page }) => {
		await page.goto("/music/list/2026-10");
		await page.getByRole("link", { name: "Radiohead" }).click();
		await expect(page.getByRole("heading", { name: "Radiohead", level: 2 })).toBeVisible();

		await page.goto("/music/history/2026-10");
		await page.getByRole("link", { name: "Nirvana" }).click();
		await expect(page.getByRole("heading", { name: "Nirvana", level: 2 })).toBeVisible();
	});

	test("open an artist from an album: their albums, each opening its page", async ({ page }) => {
		await openAlbum(page, "/music/list/2026-10", okComputer.album);
		await page.locator(".presentation").getByRole("link", { name: "Radiohead" }).click();

		await expect(page.getByRole("heading", { name: "Radiohead", level: 2 })).toBeVisible();
		const section = page.locator("section.music");
		await expect(section.locator("tbody tr")).toHaveCount(2);
		await expect(section.locator("tbody tr").first().locator("td")).toHaveText([
			"OK Computer",
			"1997",
			"2",
			"20/10/26",
		]);
		await expect(section.locator("tbody tr").nth(1).locator("td")).toHaveText(["Kid A", "2000", "1", "02/09/26"]);

		await section.getByRole("link", { name: "Kid A" }).click();
		await expect(page.getByRole("heading", { name: "Kid A", level: 2 })).toBeVisible();
		await expect(page.locator(".presentation")).toContainText("1 écoute");
	});
});
