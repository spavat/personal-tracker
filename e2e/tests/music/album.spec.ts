import type { Page } from "@playwright/test";

import { expect, resetDb, SEED, test } from "../../fixtures";

const { okComputer } = SEED.music;

async function openAlbum(page: Page, url: string, title: string) {
	await page.goto(url);
	await page.getByRole("link", { name: title, exact: true }).first().click();
	const dialog = page.getByRole("dialog", { name: title });
	await expect(dialog).toBeVisible();
	return dialog;
}

test.describe("Music - Album", () => {
	test.afterEach(resetDb);

	test("open an album from the list: its fields and its listenings", async ({ page }) => {
		const dialog = await openAlbum(page, "/music/list/2026-10", okComputer.album);
		await expect(dialog.locator(".album-infos")).toContainText("Artiste : Radiohead");
		await expect(dialog.locator(".album-infos")).toContainText("Sortie : 1997");
		await expect(dialog.locator(".album-infos")).toContainText("Durée : 53min");
		await expect(dialog.locator(".album-infos")).toContainText("Genre : Rock");
		await expect(dialog.getByRole("heading", { name: "2 écoutes" })).toBeVisible();
		await expect(dialog.locator(".album-listenings li")).toHaveText(["20/10/26 train", "01/09/26"]);

		await dialog.getByRole("button", { name: "Close modal" }).click();
		await expect(dialog).not.toBeVisible();
		await expect(page).toHaveURL("/music/list/2026-10");
	});

	test("open an album from the history", async ({ page }) => {
		const dialog = await openAlbum(page, "/music/history/2026-10", okComputer.album);
		await expect(dialog.getByRole("heading", { name: "2 écoutes" })).toBeVisible();
	});

	test("link an album to another: shown in its details", async ({ page }) => {
		await page.goto("/music/list/2026-10");
		await page
			.locator("table.listenings tbody tr", { hasText: okComputer.album })
			.getByRole("button", { name: "Modifier" })
			.click();
		const edit = page.getByRole("dialog", { name: "Modifier l'écoute" });
		await edit.getByRole("button", { name: "Ajouter un lien" }).click();
		await edit.getByRole("combobox", { name: "Lien 1 : type" }).selectOption("album");
		await edit.getByRole("textbox", { name: "Lien 1", exact: true }).fill("Kid A");
		await page.locator(".search-select-item", { hasText: "Kid A" }).click();
		await edit.getByRole("combobox", { name: "Lien 1 : relation" }).fill("suivi de");
		await edit.getByRole("button", { name: "Enregistrer" }).click();
		await expect(edit).not.toBeVisible();

		const dialog = await openAlbum(page, "/music/list/2026-10", okComputer.album);
		await expect(dialog.locator(".node-links")).toContainText("suivi de");
		await expect(dialog.locator(".node-links")).toContainText("Kid A (Radiohead)");
	});

	test("open an artist from the list and the history", async ({ page }) => {
		await page.goto("/music/list/2026-10");
		await page.getByRole("link", { name: "Radiohead" }).click();
		await expect(page.getByRole("heading", { name: "Radiohead", level: 2 })).toBeVisible();

		await page.goto("/music/history/2026-10");
		await page.getByRole("link", { name: "Nirvana" }).click();
		await expect(page.getByRole("heading", { name: "Nirvana", level: 2 })).toBeVisible();
	});

	test("open an artist from an album: their albums, each opening its details", async ({ page }) => {
		const album = await openAlbum(page, "/music/list/2026-10", okComputer.album);
		await album.getByRole("link", { name: "Radiohead" }).click();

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
		const dialog = page.getByRole("dialog", { name: "Kid A" });
		await expect(dialog.getByRole("heading", { name: "1 écoute" })).toBeVisible();
	});
});
