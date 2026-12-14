import type { Page } from "@playwright/test";

import { expect, pickEntity, queryDb, resetDb, SEED, test } from "../../fixtures";

const { hollow, starFarm } = SEED.game;
const { okComputer } = SEED.music;

function playRows(page: Page) {
	return page.locator("table.plays tbody tr");
}

async function openGame(page: Page, game: { id: string; name: string }) {
	await page.goto(`/game/details/${game.id}`);
	await expect(page.getByRole("heading", { name: game.name })).toBeVisible();
}

async function openEditGame(page: Page, game: { id: string; name: string }) {
	await openGame(page, game);
	await page.locator(".presentation-with-picture").getByRole("button", { name: "Modifier" }).click();
	const dialog = page.getByRole("dialog", { name: "Modifier le jeu" });
	await expect(dialog).toBeVisible();
	return dialog;
}

test.describe("Game - Game details", () => {
	test.afterEach(resetDb);

	test("details page shows the game and its plays", async ({ page }) => {
		await openGame(page, hollow);
		const general = page.locator(".presentation-with-picture .general");
		await expect(general).toContainText("Développeur : Cherry Team");
		await expect(general).toContainText("Éditeur : Cherry Publishing");
		await expect(general).toContainText("Statut : Terminé");
		await general.getByRole("link", { name: "Cherry Team" }).click();
		await expect(page).toHaveURL(/\/entities\/[0-9a-f-]{36}$/);
		await page.goBack();
		await expect(general.getByRole("link", { name: "Steam" })).toBeVisible();

		await expect(playRows(page).locator("td:nth-child(2)")).toHaveText([
			/15\/08\/2026$/,
			/03\/02\/2026$/,
			/20\/12\/2025$/,
		]);
		await expect(playRows(page).locator("td:nth-child(3)")).toHaveText(["45min", "1h 30min", "2h"]);
		await expect(playRows(page).nth(1).locator("td").nth(4)).toHaveText("Boss final");
	});

	test("edit a game", async ({ page }) => {
		const dialog = await openEditGame(page, starFarm);
		await expect(dialog.getByRole("combobox", { name: "Crédits 2 : rôle" })).toHaveValue("publisher");
		await pickEntity(dialog, "Crédits 2", "Farm Publishing");
		// a music credit, printed under another name
		await dialog.getByRole("button", { name: "Ajouter un crédit" }).click();
		await dialog.getByRole("combobox", { name: "Crédits 3 : rôle" }).selectOption("music");
		await dialog.getByRole("combobox", { name: "Crédits 3 : type" }).selectOption("person");
		await pickEntity(dialog, "Crédits 3", "Jane Composer");
		await dialog.getByRole("button", { name: "Crédits 3 : détails" }).click();
		await dialog.getByRole("textbox", { name: "Crédits 3 crédité·e comme" }).fill("J. Composer");
		await dialog.getByRole("combobox", { name: "Statut" }).selectOption("Abandonné");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		const general = page.locator(".presentation-with-picture .general");
		await expect(general).toContainText("Développeur : Solo Dev");
		await expect(general).toContainText("Éditeur : Farm Publishing");
		await expect(general).toContainText("Musique : J. Composer");
		await expect(general).toContainText("Statut : Abandonné");
	});

	test("classify a game: its genre and subgenres, the suggestions following the genre", async ({ page }) => {
		await queryDb(`UPDATE game.game SET genre = 'Metroidvania', subgenres = '{Soulslike}' WHERE id = $1`, [
			hollow.id,
		]);
		const dialog = await openEditGame(page, starFarm);
		await expect(dialog.getByText("Choisir un genre pour ajouter des sous-genres")).toBeVisible();
		await dialog.getByRole("combobox", { name: "Genre", exact: true }).fill("Metroidvania");
		await expect(dialog.locator("#game-subgenres option")).toHaveCount(1);
		await expect(dialog.locator("#game-subgenres option")).toHaveAttribute("value", "Soulslike");
		await dialog.getByText("Ajouter un sous-genre").click();
		await dialog.getByRole("combobox", { name: "Sous-genre 1" }).fill("Soulslike");
		await dialog.getByText("Ajouter un sous-genre").click();
		await dialog.getByRole("combobox", { name: "Sous-genre 2" }).fill("Pixel art");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		await expect(page.locator(".presentation-with-picture .general")).toContainText(
			"Genre : Metroidvania › Soulslike, Pixel art",
		);

		// another genre: the subgenres known under it only
		await page.locator(".presentation-with-picture").getByRole("button", { name: "Modifier" }).click();
		await dialog.getByRole("combobox", { name: "Genre", exact: true }).fill("Farming");
		await expect(dialog.locator("#game-subgenres option")).toHaveCount(0);
	});

	test("remove the store id and the credits of a game", async ({ page }) => {
		const dialog = await openEditGame(page, hollow);
		const removeButtons = dialog.locator(".full-fields-row").getByRole("button", { name: "Supprimer" });
		// two credits and the Steam id
		await expect(removeButtons).toHaveCount(3);
		while ((await removeButtons.count()) > 0) {
			await removeButtons.first().click();
		}
		await dialog.getByRole("combobox", { name: "Statut" }).selectOption("");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		const general = page.locator(".presentation-with-picture .general");
		await page.reload();
		await expect(page.getByRole("heading", { name: hollow.name })).toBeVisible();
		await expect(general).not.toContainText("Liens :");
		await expect(general).not.toContainText("Développeur");
		await expect(general).not.toContainText("Statut");
	});

	test("link an album to a game from the picker: shown on both ends", async ({ page }) => {
		await page.goto("/music/list/2026-10");
		await page
			.locator("table.listenings tbody tr", { hasText: okComputer.album })
			.getByRole("button", { name: "Modifier" })
			.click();
		const edit = page.getByRole("dialog", { name: "Modifier l'écoute" });
		await edit.getByRole("button", { name: "Ajouter un lien" }).click();
		await edit.getByRole("combobox", { name: "Lien 1 : type" }).selectOption("game");
		await edit.getByRole("textbox", { name: "Lien 1", exact: true }).fill("hollow");
		// the developer tells two games apart
		await page.locator(".search-select-item", { hasText: "Cherry Team" }).click();
		await edit.getByRole("combobox", { name: "Lien 1 : relation" }).fill("bande originale de");
		await edit.getByRole("button", { name: "Enregistrer" }).click();
		await expect(edit).not.toBeVisible();

		await openGame(page, hollow);
		const links = page.locator(".node-links");
		await expect(links).toContainText("OK Computer (Radiohead)");
		await expect(links).toContainText("bande originale de");
		await page.goto("/music/list/2026-10");
		await page.getByRole("link", { name: okComputer.album, exact: true }).first().click();
		await expect(page.getByRole("heading", { name: okComputer.album })).toBeVisible();
		const albumLinks = page.locator(".node-links");
		await expect(albumLinks).toContainText("Hollow Quest (Cherry Team)");
		await albumLinks.getByRole("link", { name: "Hollow Quest" }).click();
		await expect(page).toHaveURL(`/game/details/${hollow.id}`);
	});

	test("a developer's entity page lists its games with its roles", async ({ page }) => {
		// Solo Dev develops and publishes Star Farm
		await openGame(page, starFarm);
		await page
			.locator(".presentation-with-picture .general")
			.getByRole("link", { name: "Solo Dev" })
			.first()
			.click();
		await expect(page.getByRole("heading", { name: "Solo Dev", level: 2 })).toBeVisible();
		await expect(page.locator(".presentation-with-picture")).toContainText("1 jeu vidéo");
		const rows = page.locator("section.game tbody tr");
		await expect(rows).toHaveCount(1);
		await expect(rows.first().locator("td").nth(0)).toHaveText(starFarm.name);
		await expect(rows.first().locator("td").nth(1)).toHaveText("Développeur, Éditeur");
	});

	test("an entity merge moves the game credits, without doubling one", async ({ page }) => {
		const id = async (name: string) =>
			(await queryDb(`SELECT id FROM core.entity WHERE name = $1`, [name]))[0].id as string;
		// Cherry Team and Cherry Publishing are one company: Hollow Quest credits it twice once merged (two roles)
		const merge = await page.request.post("/api/entities/merge", {
			data: { keepId: await id("Cherry Team"), removeId: await id("Cherry Publishing") },
		});
		expect(merge.status()).toBe(200);

		await openGame(page, hollow);
		const general = page.locator(".presentation-with-picture .general");
		await expect(general).toContainText("Développeur : Cherry Team");
		await expect(general).toContainText("Éditeur : Cherry Team");
	});

	test("add a play to the game", async ({ page }) => {
		await openGame(page, starFarm);
		await page.getByRole("button", { name: "Ajouter une partie" }).click();
		const dialog = page.getByRole("dialog", { name: "Ajouter partie" });
		await expect(dialog.getByRole("combobox", { name: "Jeu" })).toHaveValue(starFarm.id);
		await dialog.getByRole("textbox", { name: "Date *" }).fill("2026-10-01");
		await dialog.getByRole("spinbutton", { name: "Durée (min)" }).fill("75");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		await expect(playRows(page)).toHaveCount(2);
		await expect(playRows(page).first().locator("td").nth(2)).toHaveText("1h 15min");
	});

	test("edit a play", async ({ page }) => {
		await openGame(page, hollow);
		await playRows(page).first().getByRole("button", { name: "Modifier" }).click();
		const dialog = page.getByRole("dialog", { name: "Modifier la partie" });
		await expect(dialog.getByRole("spinbutton", { name: "Durée (min)" })).toHaveValue("45");
		await dialog.getByRole("spinbutton", { name: "Durée (min)" }).fill("50");
		await dialog.getByRole("textbox", { name: "Commentaire" }).fill("DLC");
		await dialog.getByRole("combobox", { name: "Origine" }).selectOption("Steam Deck");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		await expect(playRows(page).first().locator("td").nth(2)).toHaveText("50min");
		await expect(playRows(page).first().locator("td").nth(3)).toHaveText("Steam Deck");
		await expect(playRows(page).first().locator("td").nth(4)).toHaveText("DLC");
	});

	test("delete a play", async ({ page }) => {
		await openGame(page, hollow);
		await playRows(page).nth(1).getByRole("button", { name: "Supprimer" }).click();
		const dialog = page.getByRole("dialog", { name: "Supprimer partie" });
		await expect(dialog).toContainText("Durée : 1h 30min");

		await dialog.getByRole("button", { name: "Annuler" }).click();
		await expect(dialog).not.toBeVisible();
		await expect(playRows(page)).toHaveCount(3);

		await playRows(page).nth(1).getByRole("button", { name: "Supprimer" }).click();
		await dialog.getByRole("button", { name: "Supprimer" }).click();
		await expect(dialog).not.toBeVisible();
		await expect(playRows(page).locator("td:nth-child(2)")).toHaveText([/15\/08\/2026$/, /20\/12\/2025$/]);
	});
});
