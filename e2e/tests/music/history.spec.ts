import type { Page } from "@playwright/test";

import { expect, resetDb, test } from "../../fixtures";

const now = new Date();
const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

function cards(page: Page) {
	return page.locator(".card_item.listening");
}

test.describe("Music - History", () => {
	test.afterEach(resetDb);

	test("music root and history root go to the current month", async ({ page }) => {
		await page.goto("/music");
		await expect(page).toHaveURL(`/music/history/${currentMonth}`);
		await page.goto("/music/history");
		await expect(page).toHaveURL(`/music/history/${currentMonth}`);
	});

	test("a card per listening, the latest first", async ({ page }) => {
		await page.goto("/music/history/2026-09");
		// the same day: the last created first
		await expect(cards(page).locator(".title")).toHaveText(["Cross", "Pulp Fiction OST", "Kid A", "OK Computer"]);
		const cross = cards(page).first();
		await expect(cross).toContainText("Justice, Mehdi");
		await expect(cross).toContainText("Cross (2007)");
		await expect(cross).toContainText("📅 14/09/2026 ⏱️ 48min");
		// the first artist's picture, the others small
		await expect(cross.locator(".portrait-card")).toHaveCount(1);
		await expect(cross.locator(".portrait-small")).toHaveCount(1);
		await expect(cards(page).nth(1)).toContainText("Pulp Fiction OST (1994)");
		await expect(cards(page).nth(1).locator(".portrait-small")).toHaveCount(0);

		await page.goto("/music/history/2026-10");
		await expect(cards(page).filter({ hasText: "OK Computer" })).toContainText("train");
	});

	test("an empty month", async ({ page }) => {
		await page.goto("/music/history/2026-08");
		await expect(page.getByText("Aucune écoute ce mois-ci.")).toBeVisible();
		await expect(cards(page)).toHaveCount(0);
	});

	test("navigate between months", async ({ page }) => {
		await page.goto("/music/history/2026-10");
		await expect(cards(page)).toHaveCount(3);
		await page.getByRole("button", { name: "Go to previous" }).click();
		await expect(page).toHaveURL("/music/history/2026-09");
		await expect(cards(page)).toHaveCount(4);
		await page.getByRole("button", { name: "Go to next" }).click();
		await expect(page).toHaveURL("/music/history/2026-10");
	});

	test("add a listening from the history", async ({ page }) => {
		await page.goto("/music/history/2026-10");
		await page.getByRole("button", { name: "Ajouter une écoute" }).click();
		const dialog = page.getByRole("dialog", { name: "Ajouter une écoute" });
		await dialog.getByRole("button", { name: "Nouvel album" }).click();
		await dialog.getByRole("textbox", { name: "Artistes 1", exact: true }).fill("Björk");
		await page.locator(".search-select-item", { hasText: "Créer « Björk »" }).click();
		await dialog.getByRole("textbox", { name: "Titre" }).fill("Homogenic");
		await dialog.getByRole("spinbutton", { name: "Durée de l'album (min)" }).fill("44");
		await dialog.getByRole("textbox", { name: "Genre", exact: true }).fill("Trip Hop");
		await page.locator(".search-select-item", { hasText: "Créer le genre « Trip Hop »" }).click();
		await dialog.getByLabel("Date d'écoute").fill("2026-10-05");
		await dialog.getByRole("textbox", { name: "Date (ou année) de sortie" }).fill("1997");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		await expect(cards(page).locator(".title")).toHaveText(["Discovery", "OK Computer", "Homogenic", "Nevermind"]);
		await expect(cards(page).nth(2)).toContainText("📅 05/10/2026 ⏱️ 44min");
	});
});
