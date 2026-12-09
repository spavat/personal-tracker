import type { Page } from "@playwright/test";

import { expect, resetDb, SEED, test } from "../../fixtures";

const { rock, electronic } = SEED.music.genres;

const names = (page: Page, rows: string) => page.locator(`table.genres tr.${rows} td:first-child`);

function genreRow(page: Page, name: string) {
	return page.locator("table.genres tbody tr").filter({ has: page.getByRole("cell", { name, exact: true }) });
}

// The children listed under a parent genre: the child rows whose closest root row above is the parent's
function childrenOf(page: Page, parent: string) {
	return page.locator(
		`xpath=//table[contains(@class, "genres")]//tr[contains(@class, "genre-child")]` +
			`[preceding-sibling::tr[contains(@class, "genre-root")][1]/td[1][normalize-space() = "${parent}"]]/td[1]`,
	);
}

async function openEdit(page: Page, name: string) {
	await genreRow(page, name).getByRole("button", { name: "Modifier" }).click();
	const dialog = page.getByRole("dialog", { name: "Modifier le genre" });
	await expect(dialog.getByRole("textbox", { name: "Nom" })).toHaveValue(name);
	return dialog;
}

async function openDelete(page: Page, name: string) {
	await genreRow(page, name).getByRole("button", { name: "Supprimer" }).click();
	return page.getByRole("dialog", { name: "Supprimer le genre" });
}

test.describe("Music - Genres", () => {
	test.afterEach(resetDb);

	test("list the genres as a tree: the genres without parent, each with its children", async ({ page }) => {
		await page.goto("/music/genres");
		// the genres without parent, by name, each followed by its children
		await expect(names(page, "genre-root")).toHaveText([electronic.name, rock.name, "Soundtrack"]);
		await expect(childrenOf(page, rock.name)).toHaveText(["Grunge", "Hard Rock"]);
		await expect(childrenOf(page, electronic.name)).toHaveText(["Electro", "Techno"]);
		await expect(childrenOf(page, "Soundtrack")).toHaveCount(0);
		// the albums classified in each genre
		await expect(genreRow(page, "Grunge").locator("td").nth(1)).toHaveText("2");
		await expect(genreRow(page, "Hard Rock").locator("td").nth(1)).toHaveText("0");
	});

	test("add a genre under a parent genre", async ({ page }) => {
		await page.goto("/music/genres");
		await page.getByRole("button", { name: "Ajouter un genre" }).click();
		const dialog = page.getByRole("dialog", { name: "Ajouter un genre" });
		await dialog.getByRole("textbox", { name: "Nom" }).fill("House");
		// only the genres without parent can be a parent
		await expect(dialog.getByRole("combobox", { name: "Genre parent" }).locator("option")).toHaveText([
			"Aucun",
			electronic.name,
			rock.name,
			"Soundtrack",
		]);
		await dialog.getByRole("combobox", { name: "Genre parent" }).selectOption(electronic.name);
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		await expect(childrenOf(page, electronic.name)).toHaveText(["Electro", "House", "Techno"]);
	});

	test("the name is required and taken once", async ({ page }) => {
		await page.goto("/music/genres");
		await page.getByRole("button", { name: "Ajouter un genre" }).click();
		const dialog = page.getByRole("dialog", { name: "Ajouter un genre" });
		await dialog.getByRole("button", { name: "Enregistrer" }).click();
		await expect(dialog.getByText("Le nom est obligatoire")).toBeVisible();

		await dialog.getByRole("textbox", { name: "Nom" }).fill("grunge");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();
		await expect(dialog.getByText("Ce genre existe déjà")).toBeVisible();
	});

	test("rename a parent genre and take a genre out of it: the stats follow", async ({ page }) => {
		await page.goto("/music/genres");
		let dialog = await openEdit(page, rock.name);
		// a genre with children stays a parent
		await expect(dialog.getByRole("combobox", { name: "Genre parent" })).toBeDisabled();
		await dialog.getByRole("textbox", { name: "Nom" }).fill("Rock & co");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();
		await expect(dialog).not.toBeVisible();

		dialog = await openEdit(page, "Grunge");
		await dialog.getByRole("combobox", { name: "Genre parent" }).selectOption("Aucun");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();
		await expect(dialog).not.toBeVisible();
		await expect(childrenOf(page, "Rock & co")).toHaveText(["Hard Rock"]);
		await expect(names(page, "genre-root")).toHaveText([electronic.name, "Grunge", "Rock & co", "Soundtrack"]);

		// Grunge is now a genre on its own in the stats
		await page.goto("/music/stats/2026");
		await expect(
			page.locator(".stats-music-genre .recharts-wrapper").first().locator(".recharts-yAxis-tick-labels text"),
		).toHaveText(["Rock & co", "Electronic", "Grunge", "Soundtrack"]);
	});

	test("delete a genre: refused while albums use it, its children lose their parent", async ({ page }) => {
		await page.goto("/music/genres");
		let dialog = await openDelete(page, "Grunge");
		await expect(dialog).toContainText("Il est utilisé par 2 album(s)");
		await dialog.getByRole("button", { name: "Supprimer" }).click();
		await expect(
			dialog.getByText("Le genre est utilisé par 2 album(s) : impossible de le supprimer"),
		).toBeVisible();
		await dialog.getByRole("button", { name: "Annuler" }).click();
		await expect(dialog).not.toBeVisible();

		dialog = await openDelete(page, electronic.name);
		await expect(dialog).toContainText("Ses sous-genres (Electro, Techno) n'auront plus de genre parent.");
		await dialog.getByRole("button", { name: "Supprimer" }).click();
		await expect(dialog).not.toBeVisible();
		await expect(names(page, "genre-root")).toHaveText(["Electro", rock.name, "Soundtrack", "Techno"]);
	});
});
