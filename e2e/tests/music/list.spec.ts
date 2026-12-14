import type { Locator, Page } from "@playwright/test";

import { expect, resetDb, SEED, test } from "../../fixtures";

const { discovery, okComputer, nevermind, cross, pulpFiction } = SEED.music;

const now = new Date();
const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

function listeningRows(page: Page) {
	return page.locator("table.listenings tbody tr");
}

function listeningRow(page: Page, album: string) {
	return listeningRows(page).filter({ hasText: album });
}

async function openAddModal(page: Page) {
	await page.goto("/music/list/2026-10");
	await page.getByRole("button", { name: "Ajouter une écoute" }).click();
	const dialog = page.getByRole("dialog", { name: "Ajouter une écoute" });
	await expect(dialog).toBeVisible();
	return dialog;
}

async function openEditModal(page: Page, album: string) {
	await page.goto("/music/list/2026-10");
	await listeningRow(page, album).getByRole("button", { name: "Modifier" }).click();
	const dialog = page.getByRole("dialog", { name: "Modifier l'écoute" });
	await expect(dialog).toBeVisible();
	return dialog;
}

// Picks the entity of this name for an artist row (1-based), or creates it
async function pickArtist(dialog: Locator, row: number, name: string, { create = false } = {}) {
	const input = dialog.getByRole("textbox", { name: `Artistes ${row}`, exact: true });
	await input.fill(name);
	const items = dialog.page().locator(".search-select-item");
	await (create ? items.filter({ hasText: `Créer « ${name} »` }) : items.getByText(name, { exact: true })).click();
	// the typed name shows while the list is open: the blur marks the pick (after the entity is created)
	await expect(input).not.toBeFocused();
	await expect(input).toHaveValue(name);
}

// Picks an album already listened to, searched by its title or an artist
async function pickAlbum(dialog: Locator, search: string, label: string) {
	await dialog.getByRole("textbox", { name: "Album déjà écouté" }).fill(search);
	await dialog.page().locator(".search-select-item", { hasText: label }).click();
}

// Picks the genre of this name, or creates it
async function pickGenre(dialog: Locator, name: string, { create = false } = {}) {
	const input = dialog.getByRole("textbox", { name: "Genre", exact: true });
	await input.fill(name);
	const items = dialog.page().locator(".search-select-item");
	await (
		create ? items.filter({ hasText: `Créer le genre « ${name} »` }) : items.getByText(name, { exact: true })
	).click();
	await expect(input).toHaveValue(name);
}

async function fillNewAlbum(
	dialog: Locator,
	values: { artist: string; title: string; duration: string; genre: string; create?: boolean; newGenre?: boolean },
) {
	await dialog.getByRole("button", { name: "Nouvel album" }).click();
	await pickArtist(dialog, 1, values.artist, { create: values.create });
	await dialog.getByRole("textbox", { name: "Titre" }).fill(values.title);
	await dialog.getByRole("spinbutton", { name: "Durée de l'album (min)" }).fill(values.duration);
	await pickGenre(dialog, values.genre, { create: values.newGenre });
}

test.describe("Music - List", () => {
	test.afterEach(resetDb);

	test("list root redirects to the current month", async ({ page }) => {
		await page.goto("/music/list");
		await expect(page).toHaveURL(`/music/list/${currentMonth}`);
	});

	test("list shows the listenings of the month", async ({ page }) => {
		await page.goto("/music/list/2026-10");
		await expect(listeningRows(page)).toHaveCount(3);
		// Same day: the last created first
		await expect(listeningRows(page).nth(0).locator("td")).toHaveText([
			"1",
			"mar. 20/10/26",
			`${discovery.artist} - ${discovery.album}`,
			"12/03/2001",
			"1h 01min",
			"Electro",
			"",
			" ",
		]);
		await expect(listeningRows(page).nth(1).locator("td").nth(2)).toHaveText(
			`${okComputer.artist} - ${okComputer.album}`,
		);
		await expect(listeningRows(page).nth(1).locator("td").nth(6)).toHaveText("train");
		await expect(listeningRows(page).nth(2).locator("td").nth(3)).toHaveText("1991");
	});

	test("several artists and an unknown release", async ({ page }) => {
		await page.goto("/music/list/2026-09");
		await expect(listeningRow(page, cross.album).locator("td").nth(2)).toHaveText(
			`Justice • Mehdi - ${cross.album}`,
		);

		await page.goto("/music/list/2025-12");
		await expect(listeningRows(page).first().locator("td").nth(3)).toHaveText("????");
	});

	test("an empty month", async ({ page }) => {
		await page.goto("/music/list/2026-08");
		await expect(page.getByText("Aucune écoute trouvée.")).toBeVisible();
	});

	test("navigate between months", async ({ page }) => {
		await page.goto("/music/list/2026-10");
		await page.getByRole("button", { name: "Go to previous" }).click();
		await expect(page).toHaveURL("/music/list/2026-09");
		await expect(listeningRows(page)).toHaveCount(4);

		await page.goto("/music/list/2024-01");
		await expect(page.getByRole("button", { name: "Go to previous" })).toBeDisabled();

		await page.goto(`/music/list/${currentMonth}`);
		await expect(page.getByRole("button", { name: "Go to next" })).toBeDisabled();
	});

	test("add a listening of a new album, its artists new or not", async ({ page }) => {
		const dialog = await openAddModal(page);
		await fillNewAlbum(dialog, {
			artist: "Massive Attack",
			title: "Mezzanine",
			duration: "63",
			genre: "Trip Hop",
			create: true,
			newGenre: true,
		});
		// Second artist: an existing entity
		await dialog.getByRole("button", { name: "Ajouter un crédit" }).click();
		await pickArtist(dialog, 2, "Radiohead");
		await dialog.getByRole("button", { name: "Artistes 2 : détails" }).click();
		await dialog.getByRole("textbox", { name: "Artistes 2 crédité·e comme" }).fill("Thom & co");
		await dialog.getByRole("textbox", { name: "Date (ou année) de sortie" }).fill("1998-04-20");
		await dialog.getByLabel("Date d'écoute").fill("2026-10-25");
		await dialog.getByText("Ajouter un tag").click();
		await dialog.locator('input[name="contextTags.0.value"]').fill("casque");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		await expect(listeningRows(page)).toHaveCount(4);
		await expect(listeningRows(page).first().locator("td")).toHaveText([
			"1",
			"dim. 25/10/26",
			"Massive Attack • Thom & co - Mezzanine",
			"20/04/1998",
			"1h 03min",
			"Trip Hop",
			"casque",
			" ",
		]);
	});

	test("add a partial listening of an album already listened to", async ({ page }) => {
		const dialog = await openAddModal(page);
		await pickAlbum(dialog, "radiohead", "Radiohead - OK Computer");
		await expect(dialog.locator(".album-summary")).toHaveText("1997 · 53min · Rock");
		await dialog.getByLabel("Date d'écoute").fill("2026-10-26");
		await dialog.getByRole("spinbutton", { name: "Durée écoutée (min)" }).fill("20");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		const row = listeningRows(page).first();
		await expect(row.locator("td").nth(2)).toHaveText(`${okComputer.artist} - ${okComputer.album}`);
		await expect(row.locator("td").nth(4)).toHaveText("20min");
		await expect(row.getByTitle("Écoute partielle")).toBeVisible();
	});

	test("the add form shows the missing fields", async ({ page }) => {
		const dialog = await openAddModal(page);
		await dialog.getByRole("button", { name: "Enregistrer" }).click();
		await expect(dialog.getByText("L'album est obligatoire")).toBeVisible();

		await dialog.getByRole("button", { name: "Nouvel album" }).click();
		await dialog.getByRole("button", { name: "Enregistrer" }).click();
		await expect(dialog.getByText("L'artiste est obligatoire")).toBeVisible();
		await expect(dialog.getByText("Le titre est obligatoire")).toBeVisible();
		await expect(dialog.getByText("La durée est obligatoire")).toBeVisible();
		await expect(listeningRows(page)).toHaveCount(3);
	});

	test("cancel the add modal", async ({ page }) => {
		const dialog = await openAddModal(page);
		await fillNewAlbum(dialog, { artist: "Radiohead", title: "Amnesiac", duration: "44", genre: "Rock" });
		await dialog.getByRole("button", { name: "Annuler" }).click();
		await expect(dialog).not.toBeVisible();
		await expect(listeningRows(page)).toHaveCount(3);
	});

	test("paste the Navidrome data of a new album", async ({ page }) => {
		const dialog = await openAddModal(page);
		const paste = dialog.getByRole("textbox", { name: "Coller les données de Navidrome" });
		await expect(paste).toBeFocused();
		await paste.fill(
			JSON.stringify({
				listeningDate: "2026-10-26",
				artist: "Radiohead • Beth Gibbons",
				album: "Dummy",
				releaseDate: "1994",
				genre: "rock",
				duration: 49,
			}),
		);
		await expect(dialog.locator(".paste-notice")).toHaveText("Nouvel album");
		// an existing entity is picked, an unknown name is left to search
		await expect(dialog.getByRole("textbox", { name: "Artistes 1", exact: true })).toHaveValue("Radiohead");
		await expect(dialog.getByRole("textbox", { name: "Artistes 2", exact: true })).toHaveAttribute(
			"placeholder",
			"Beth Gibbons",
		);
		await expect(dialog.getByRole("textbox", { name: "Titre" })).toHaveValue("Dummy");
		await expect(dialog.getByRole("spinbutton", { name: "Durée de l'album (min)" })).toHaveValue("49");
		// the genre of that name, case ignored
		await expect(dialog.getByRole("textbox", { name: "Genre", exact: true })).toHaveValue("Rock");
		// focused, the name to look for is typed in
		const secondArtist = dialog.getByRole("textbox", { name: "Artistes 2", exact: true });
		await secondArtist.click();
		await page.locator(".search-select-item", { hasText: "Créer « Beth Gibbons » (inconnu)" }).click();
		// picked once created
		await expect(secondArtist).not.toBeFocused();
		await expect(secondArtist).toHaveValue("Beth Gibbons");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		await expect(listeningRows(page).first()).toContainText("Radiohead • Beth Gibbons - Dummy");
	});

	test("paste the Navidrome data of an album already listened to", async ({ page }) => {
		const dialog = await openAddModal(page);
		await dialog.getByRole("textbox", { name: "Coller les données de Navidrome" }).fill(
			JSON.stringify({
				listeningDate: "2026-10-26",
				artist: "Radiohead",
				album: "OK Computer",
				releaseDate: "1997",
				genre: "Rock",
				duration: 53,
			}),
		);
		await expect(dialog.locator(".paste-notice")).toHaveText("Album déjà écouté");
		await expect(dialog.getByRole("textbox", { name: "Album déjà écouté" })).toHaveValue("Radiohead - OK Computer");
		// the whole album: no duration of its own
		await expect(dialog.getByRole("spinbutton", { name: "Durée écoutée (min)" })).toHaveValue("");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		await expect(listeningRows(page).first().locator("td").nth(4)).toHaveText("53min");
	});

	test("invalid Navidrome data is ignored", async ({ page }) => {
		const errors: Array<string> = [];
		page.on("pageerror", (error) => errors.push(error.message));
		const dialog = await openAddModal(page);
		await dialog.getByRole("textbox", { name: "Coller les données de Navidrome" }).fill("not json");
		await expect(dialog.getByRole("textbox", { name: "Album déjà écouté" })).toHaveValue("");
		expect(errors).toEqual([]);
	});

	test("edit a listening and its album", async ({ page }) => {
		const dialog = await openEditModal(page, nevermind.album);
		await expect(dialog.getByRole("textbox", { name: "Artistes 1", exact: true })).toHaveValue(nevermind.artist);
		await expect(dialog.getByRole("textbox", { name: "Titre" })).toHaveValue(nevermind.album);

		await dialog.getByRole("textbox", { name: "Titre" }).fill("Nevermind (Deluxe)");
		await dialog.getByRole("spinbutton", { name: "Durée de l'album (min)" }).fill("80");
		await dialog.getByText("Ajouter un tag").click();
		await dialog.locator('input[name="contextTags.0.value"]').fill("voiture");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		const row = listeningRow(page, "Nevermind (Deluxe)");
		await expect(row.locator("td").nth(4)).toHaveText("1h 20min");
		await expect(row.locator("td").nth(6)).toHaveText("voiture");
	});

	test("edit the artists of an album listened to twice: both listenings follow", async ({ page }) => {
		const dialog = await openEditModal(page, okComputer.album);
		await expect(dialog.getByText("Modifier l'album modifie ses 2 écoutes.")).toBeVisible();
		await dialog.getByRole("button", { name: "Ajouter un crédit" }).click();
		await pickArtist(dialog, 2, "Nirvana");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		await expect(listeningRow(page, okComputer.album).locator("td").nth(2)).toHaveText(
			"Radiohead • Nirvana - OK Computer",
		);
		await page.goto("/music/list/2026-09");
		await expect(listeningRow(page, okComputer.album).locator("td").nth(2)).toHaveText(
			"Radiohead • Nirvana - OK Computer",
		);
	});

	test("remove the context tag of a listening", async ({ page }) => {
		const dialog = await openEditModal(page, okComputer.album);
		await expect(dialog.locator('input[name="contextTags.0.value"]')).toHaveValue("train");
		await dialog.locator(".badge-edit span", { hasText: "✕" }).click();
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		await expect(listeningRow(page, okComputer.album).locator("td").nth(6)).toHaveText("");
		await page.reload();
		await expect(listeningRow(page, okComputer.album).locator("td").nth(6)).toHaveText("");
	});

	test("delete a listening", async ({ page }) => {
		await page.goto("/music/list/2026-10");
		await listeningRow(page, discovery.album).getByRole("button", { name: "Supprimer" }).click();
		const dialog = page.getByRole("dialog", { name: "Supprimer une écoute" });
		await expect(dialog).toContainText(`Artiste : ${discovery.artist}`);
		await expect(dialog).toContainText(`Album : ${discovery.album}`);

		await dialog.getByRole("button", { name: "Annuler" }).click();
		await expect(dialog).not.toBeVisible();
		await expect(listeningRows(page)).toHaveCount(3);

		await listeningRow(page, discovery.album).getByRole("button", { name: "Supprimer" }).click();
		await dialog.getByRole("button", { name: "Supprimer" }).click();
		await expect(dialog).not.toBeVisible();
		await expect(listeningRows(page)).toHaveCount(2);
		await expect(listeningRow(page, discovery.album)).toHaveCount(0);
	});

	test("ctrl+shift+n opens the add modal", async ({ page }) => {
		await page.goto("/music/list/2026-10");
		await expect(listeningRows(page)).toHaveCount(3);
		await page.keyboard.press("Control+Shift+N");
		await expect(page.getByRole("dialog", { name: "Ajouter une écoute" })).toBeVisible();
	});

	test("search an album and listen to it again", async ({ page }) => {
		await page.goto("/music/list/2026-10");
		// The shortcut is listened once the page is loaded
		await expect(listeningRows(page)).toHaveCount(3);
		await page.keyboard.press("Control+Shift+F");
		const search = page.getByPlaceholder("Recherche");
		await expect(search).toBeFocused();

		// Listened twice: a single result
		await search.fill("radiohead");
		await expect(page.locator(".search .result-item")).toHaveCount(2);
		await search.fill("justice");
		await expect(page.locator(".search .result-item")).toHaveText([/Justice, Mehdi\s*Cross/]);

		await search.fill("pulp");
		await page.locator(".search .result-item").first().getByRole("button", { name: "Nouvelle écoute" }).click();
		await expect(page).toHaveURL("/music/list/2026-10");
		const dialog = page.getByRole("dialog", { name: "Ajouter une écoute" });
		await expect(dialog.getByRole("textbox", { name: "Album déjà écouté" })).toHaveValue(
			`${pulpFiction.artist} - ${pulpFiction.album}`,
		);
		await expect(dialog.locator(".album-summary")).toHaveText("1994 · 41min · Soundtrack");
		await dialog.getByLabel("Date d'écoute").fill("2026-10-26");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		await expect(listeningRows(page).first()).toContainText(pulpFiction.album);
	});

	test("search an album and open its page", async ({ page }) => {
		await page.goto("/music/list/2026-10");
		await expect(listeningRows(page)).toHaveCount(3);
		await page.keyboard.press("Control+Shift+F");
		const search = page.getByPlaceholder("Recherche");
		await search.fill("pulp");
		await expect(page.locator(".search .result-item")).toHaveText([/Pulp Fiction OST \(41min\)/]);
		await page.locator(".search .result-item").first().click();

		await expect(page).toHaveURL(/\/music\/album\/[0-9a-f-]{36}$/);
		await expect(page.getByRole("heading", { name: pulpFiction.album, level: 2 })).toBeVisible();
	});

	test("search an album and listen to it again from a page without add modal: over the album's page", async ({
		page,
	}) => {
		await page.goto("/music/genres");
		await expect(page.locator("table.genres tbody tr").first()).toBeVisible();
		await page.keyboard.press("Control+Shift+F");
		await page.getByPlaceholder("Recherche").fill("pulp");
		await page.locator(".search .result-item").first().getByRole("button", { name: "Nouvelle écoute" }).click();

		const dialog = page.getByRole("dialog", { name: "Ajouter une écoute" });
		await expect(dialog.getByRole("textbox", { name: "Album déjà écouté" })).toHaveValue(
			`${pulpFiction.artist} - ${pulpFiction.album}`,
		);
		await dialog.getByLabel("Date d'écoute").fill("2026-10-26");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		await expect(page).toHaveURL(/\/music\/album\/[0-9a-f-]{36}$/);
		await expect(page.locator("table.listenings tbody tr").first()).toContainText("26/10/26");
	});
});
