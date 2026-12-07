import type { Locator, Page } from "@playwright/test";

import { expect, resetDb, SEED, test } from "../../fixtures";

const { spectacles, places, artists, futureYear } = SEED.show;

function spectacleRows(page: Page) {
	// Group title rows have a single cell
	return page.locator("table.spectacles tbody tr").filter({ has: page.locator("td:nth-child(2)") });
}

function groupTitles(page: Page) {
	return page.locator("table.spectacles tbody tr td[colspan]");
}

function performanceRows(page: Page) {
	return page.locator("table.performances tbody tr").filter({ has: page.locator("td:nth-child(3)") });
}

async function openSpectacle(page: Page, spectacle: { id: string; name: string }) {
	await page.goto(`/shows/spectacles/${spectacle.id}`);
	await expect(page.getByRole("heading", { name: spectacle.name, exact: true })).toBeVisible();
}

// Adds a credit from the form's footer: an existing entity found by `search`, or a new one named `create`
async function addCredit(
	page: Page,
	dialog: Locator,
	credit: {
		category: string;
		label?: string;
		main?: boolean;
		kind?: string;
		search?: string;
		pick?: string;
		create?: string;
	},
) {
	const footer = dialog.locator("tfoot");
	await footer.getByLabel("Catégorie du nouveau crédit").selectOption({ label: credit.category });
	await footer.getByLabel("Libellé du nouveau crédit").fill(credit.label ?? "");
	await footer.getByLabel("Principal du nouveau crédit").setChecked(credit.main ?? true);
	await footer.getByLabel("Type du nouveau crédit").selectOption({ label: credit.kind ?? "Personne" });
	if (credit.create) {
		await footer.locator(".search-select input").fill(credit.create);
		await dialog.locator(".search-select-item.create").click();
		await expect(footer.locator(".search-select input")).toHaveValue(credit.create);
	} else {
		await footer.locator(".search-select input").fill(credit.search!);
		await dialog.locator(".search-select-item", { hasText: credit.pick }).click();
	}
	await footer.getByRole("button", { name: "Ajouter" }).click();
}

async function openAddPerformance(page: Page) {
	await page.getByRole("button", { name: "Ajouter une représentation" }).click();
	const dialog = page.getByRole("dialog", { name: "Ajouter une représentation" });
	await expect(dialog).toBeVisible();
	return dialog;
}

test.describe("Shows - Spectacles", () => {
	test.afterEach(resetDb);

	test("list shows all the spectacles", async ({ page }) => {
		await page.goto("/shows/spectacles");
		await expect(groupTitles(page)).toHaveText([`Années 2025 - ${futureYear} (3 spectacles - 6 représentations)`]);
		await expect(spectacleRows(page).locator("td:nth-child(2)")).toHaveText([
			spectacles.miserablesParis.name,
			spectacles.miserablesLondres.name,
			spectacles.hamlet.name,
		]);
		const paris = spectacleRows(page).first();
		await expect(paris.locator("td").nth(2)).toHaveText("2");
		// One line per place name: before and after the rename
		await expect(paris.locator("td").nth(3).getByRole("link")).toHaveText([
			places.chatelet.formerName,
			places.chatelet.name,
		]);
		await expect(paris.locator("td").nth(4).locator(".canceled")).toHaveText("21/02/26 ");
		await expect(spectacleRows(page).nth(1).locator("td").nth(4)).toContainText(`📅15/01/${futureYear % 100}`);
	});

	test("group the list by year", async ({ page }) => {
		await page.goto("/shows/spectacles");
		await page.getByRole("checkbox", { name: "Grouper par année" }).check();
		await expect(groupTitles(page)).toHaveText([
			`Année ${futureYear} (1 spectacles - 1 représentations)`,
			"Année 2026 (2 spectacles - 3 représentations)",
			"Année 2025 (2 spectacles - 2 représentations)",
		]);

		// Stored: still grouped after a reload
		await page.reload();
		await expect(page.getByRole("checkbox", { name: "Grouper par année" })).toBeChecked();
		await expect(groupTitles(page)).toHaveCount(3);
	});

	test("details page lists the performances and their cast", async ({ page }) => {
		await openSpectacle(page, spectacles.miserablesParis);
		await expect(page.getByRole("heading", { name: "Représentations (3)" })).toBeVisible();
		await expect(performanceRows(page)).toHaveCount(3);
		await expect(performanceRows(page).first().locator("td").nth(3)).toHaveText(places.chatelet.formerName);
		// The canceled performance has no number
		await expect(performanceRows(page).locator("td:first-child")).toHaveText(["1", "", "2"]);

		// The first cell toggles the cast row
		await performanceRows(page).first().locator("td").first().click();
		const castRow = page.locator("table.performances tbody tr").nth(1);
		await expect(castRow.locator("li")).toHaveText([
			`${artists.alice.name} - Fantine`,
			`${artists.bob.name} - Javert`,
		]);
		await performanceRows(page).first().locator("td").first().click();
		await expect(page.locator("table.performances li")).toHaveCount(0);
	});

	test("add a performance with an existing place", async ({ page }) => {
		await openSpectacle(page, spectacles.hamlet);
		const dialog = await openAddPerformance(page);
		await expect(dialog.getByRole("combobox", { name: "Spectacle" })).toHaveValue(String(spectacles.hamlet.id));
		await dialog.locator('select[name="performance.placeId"]').selectOption({ label: places.chatelet.name });
		await dialog.getByLabel("Date").fill("2026-11-20T20:00");
		await dialog.getByRole("textbox", { name: "Place" }).fill("R4");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		await expect(page.getByRole("heading", { name: "Représentations (3)" })).toBeVisible();
		await expect(performanceRows(page).nth(2).locator("td").nth(3)).toHaveText(places.chatelet.name);
	});

	test("add a performance in a new place", async ({ page }) => {
		await openSpectacle(page, spectacles.hamlet);
		const dialog = await openAddPerformance(page);
		await dialog.locator(".panel", { hasText: "Lieu" }).getByRole("button", { name: "Ajouter" }).click();
		await expect(dialog.getByRole("heading", { name: "Nouveau lieu" })).toBeVisible();
		await dialog.getByRole("textbox", { name: "Nom *" }).fill("Globe Theatre");
		await dialog.getByRole("textbox", { name: "Adresse" }).fill("21 New Globe Walk, London");
		await dialog.getByRole("textbox", { name: "Pays" }).fill("gb");
		await dialog.getByLabel("Date").fill("2026-11-21T19:30");
		await dialog.getByRole("textbox", { name: "Place" }).fill("Y1");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		await expect(performanceRows(page).nth(2).locator("td").nth(3)).toHaveText("Globe Theatre");
		await page.goto("/shows/places");
		await expect(page.locator("table.places tbody tr")).toHaveCount(5);
	});

	test("add a model", async ({ page }) => {
		await openSpectacle(page, spectacles.hamlet);
		await page.getByRole("button", { name: "Ajouter un modèle" }).click();
		const dialog = page.getByRole("dialog", { name: "Ajouter un modèle" });
		await expect(dialog).toBeVisible();
		await dialog.getByRole("textbox", { name: "Nom*" }).fill("Création 2026");

		// A model needs at least one role
		await dialog.getByRole("button", { name: "Enregistrer" }).click();
		await expect(dialog.getByText("roles")).toBeVisible();

		const footer = dialog.locator("tfoot");
		await footer.locator('input[name="role"]').fill("Hamlet");
		await footer.locator('input[name="main"]').check();
		await footer.locator(".search-select input").fill("ali");
		await dialog.locator(".search-select-item", { hasText: artists.alice.name }).click();
		await footer.getByRole("button", { name: "Ajouter" }).click();
		// No artist needed in a model
		await footer.locator('input[name="role"]').fill("Ophélie");
		await footer.getByRole("button", { name: "Ajouter" }).click();
		await expect(dialog.locator("tbody tr")).toHaveCount(2);
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		const card = page.locator(".card_item", { hasText: "Création 2026" });
		await expect(card).toBeVisible();
		await card.getByText("2 rôles").click();
		await expect(card.locator("li")).toHaveText([`Hamlet : ${artists.alice.name}`, "Ophélie"]);
	});

	test("edit a model", async ({ page }) => {
		await openSpectacle(page, spectacles.miserablesParis);
		const card = page.locator(".card_item", { hasText: "Distribution 2026" });
		await card.getByRole("button", { name: "Modifier" }).click();
		const dialog = page.getByRole("dialog", { name: "Modifier le modèle" });
		await expect(dialog.getByRole("textbox", { name: "Nom*" })).toHaveValue("Distribution 2026");
		await expect(dialog.locator("tbody tr")).toHaveCount(2);

		await dialog.getByRole("textbox", { name: "Nom*" }).fill("Distribution 2027");
		const javert = dialog.locator("tbody tr").nth(1);
		await javert.locator(".search-select input").fill("bob");
		await dialog.locator(".search-select-item", { hasText: artists.bob.name }).click();
		await dialog.getByRole("button", { name: "Enregistrer" }).click();

		await expect(dialog).not.toBeVisible();
		const updated = page.locator(".card_item", { hasText: "Distribution 2027" });
		await updated.getByText("2 rôles").click();
		await expect(updated.locator("li")).toHaveText([
			`Fantine : ${artists.alice.name}`,
			`Javert : ${artists.bob.name}`,
		]);
	});

	test("delete a model", async ({ page }) => {
		await openSpectacle(page, spectacles.miserablesParis);
		const card = page.locator(".card_item", { hasText: "Distribution 2026" });
		await card.getByRole("button", { name: "Supprimer" }).click();
		const dialog = page.getByRole("dialog", { name: "Supprimer modèle" });
		await expect(dialog).toContainText("Spectacle : Les Misérables (Paris)");
		await expect(dialog).toContainText("Rôles définis : 2");

		await dialog.getByRole("button", { name: "Annuler" }).click();
		await expect(dialog).not.toBeVisible();
		await expect(card).toBeVisible();

		await card.getByRole("button", { name: "Supprimer" }).click();
		await dialog.getByRole("button", { name: "Supprimer" }).click();
		await expect(dialog).not.toBeVisible();
		await expect(page.getByRole("heading", { name: "Modèles" })).not.toBeVisible();
	});

	test("edit the description, links and tracklist", async ({ page }) => {
		await openSpectacle(page, spectacles.miserablesParis);
		await expect(page.getByRole("heading", { name: "Programme" })).not.toBeVisible();

		await page.locator(".presentation .title").getByRole("button", { name: "Modifier" }).click();
		const dialog = page.getByRole("dialog", { name: "Modifier le spectacle" });
		await dialog
			.getByRole("textbox", { name: "Description", exact: true })
			.fill("Comédie musicale d'après Victor Hugo");
		await dialog.getByRole("textbox", { name: "Source de la description" }).fill("pas une url");
		await dialog.getByRole("button", { name: "Ajouter un lien" }).click();
		await dialog.getByPlaceholder("Libellé").fill("Wikipédia");
		await dialog
			.getByPlaceholder("https://")
			.fill("https://fr.wikipedia.org/wiki/Les_Misérables_(comédie_musicale)");
		await dialog
			.locator("textarea.tracklist-input")
			.fill("# Acte 1\n- Prologue\n- Valjean *(chanson)*\n# Acte 2\n- Final");

		// the source must be a URL (checked by the browser: the form is not sent)
		await dialog.getByRole("button", { name: "Enregistrer" }).click();
		await expect(dialog).toBeVisible();
		expect(
			await dialog
				.getByRole("textbox", { name: "Source de la description" })
				.evaluate((el: HTMLInputElement) => el.validity.valid),
		).toBe(false);
		await dialog.getByRole("textbox", { name: "Source de la description" }).fill("https://fr.wikipedia.org");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();
		await expect(dialog).not.toBeVisible();

		await expect(page.locator(".description")).toContainText("Comédie musicale d'après Victor Hugo");
		await expect(page.locator(".description").getByRole("link", { name: "(source)" })).toHaveAttribute(
			"href",
			"https://fr.wikipedia.org",
		);
		await expect(page.locator(".presentation .general").getByRole("link", { name: "Wikipédia" })).toBeVisible();
		const tracklist = page.locator(".tracklist");
		await expect(tracklist.locator("h4")).toHaveText(["Acte 1", "Acte 2"]);
		await expect(tracklist.locator("li")).toHaveText(["Prologue", "Valjean (chanson)", "Final"]);
		await expect(tracklist.locator("em")).toHaveText("(chanson)");

		// emptied fields are removed from the page
		await page.reload();
		await page.locator(".presentation .title").getByRole("button", { name: "Modifier" }).click();
		await dialog.getByRole("textbox", { name: "Description", exact: true }).fill("");
		await dialog.getByRole("button", { name: "Supprimer" }).click();
		await dialog.locator("textarea.tracklist-input").fill("");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();
		await expect(dialog).not.toBeVisible();
		await expect(page.locator(".description")).toHaveCount(0);
		await expect(page.locator(".presentation .general a")).toHaveCount(0);
		await expect(page.getByRole("heading", { name: "Programme" })).not.toBeVisible();
	});

	test("classify a spectacle: a type and tags, the tags already used suggested", async ({ page }) => {
		await openSpectacle(page, spectacles.miserablesParis);
		await page.locator(".presentation .title").getByRole("button", { name: "Modifier" }).click();
		const dialog = page.getByRole("dialog", { name: "Modifier le spectacle" });

		await dialog.getByRole("combobox", { name: "Type" }).selectOption({ label: "Comédie musicale" });
		// the tag of the London production is suggested
		await expect(dialog.locator("#spectacle-tags option")).toHaveAttribute("value", "adaptation de roman");
		await dialog.getByText("Ajouter un tag").click();
		await dialog.getByRole("combobox", { name: "Tag 1" }).fill("adaptation de roman");
		await dialog.getByText("Ajouter un tag").click();
		await dialog.getByRole("combobox", { name: "Tag 2" }).fill(" Revival ");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();
		await expect(dialog).not.toBeVisible();

		// trimmed and lowercased
		const general = page.locator(".presentation .general");
		await expect(general).toContainText("Type : Comédie musicale");
		await expect(general.locator(".spectacle-tags .badge")).toHaveText(["adaptation de roman", "revival"]);

		// kept in the form, and back to none
		await page.locator(".presentation .title").getByRole("button", { name: "Modifier" }).click();
		await expect(dialog.getByRole("combobox", { name: "Type" })).toHaveValue("musical");
		await dialog.getByRole("combobox", { name: "Type" }).selectOption({ label: "Non renseigné" });
		await dialog.getByRole("combobox", { name: "Tag 1" }).fill("");
		await dialog.getByRole("combobox", { name: "Tag 2" }).fill("");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();
		await expect(dialog).not.toBeVisible();
		await expect(general).not.toContainText("Type :");
		await expect(general.locator(".spectacle-tags")).toHaveCount(0);
	});
});

test.describe("Shows - Spectacles - creative team", () => {
	test.afterEach(resetDb);

	function team(page: Page) {
		return page.locator(".creative-team", { has: page.getByRole("heading", { name: /Équipe artistique/ }) });
	}

	test("add, reorder, then edit the creative team", async ({ page }) => {
		await openSpectacle(page, spectacles.hamlet);
		await expect(team(page)).toContainText("Aucun crédit");
		await page.getByRole("button", { name: "Modifier : Équipe artistique" }).click();
		const dialog = page.getByRole("dialog", { name: "Équipe artistique" });
		await expect(dialog).toBeVisible();

		await addCredit(page, dialog, { category: "Mise en scène", search: "ali", pick: artists.alice.name });
		await addCredit(page, dialog, { category: "Mise en scène", search: "cla", pick: artists.claire.name });
		await addCredit(page, dialog, {
			category: "Mise en scène",
			label: "Assistant à la mise en scène",
			main: false,
			search: "bob",
			pick: artists.bob.name,
		});
		await addCredit(page, dialog, { category: "Écriture", label: "Texte", create: "William Shakespeare" });
		await addCredit(page, dialog, {
			category: "Production",
			kind: "Organisation",
			create: "Royal Shakespeare Company",
		});
		await expect(dialog.locator("tbody tr")).toHaveCount(5);

		// Claire dragged by her handle above Alice
		const handles = dialog.locator("tbody .fa-grip-vertical");
		const from = (await handles.nth(1).boundingBox())!;
		const to = (await handles.nth(0).boundingBox())!;
		await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
		await page.mouse.down();
		for (let step = 1; step <= 10; step++) {
			await page.mouse.move(from.x + from.width / 2, from.y + ((to.y - from.y) * step) / 10 + from.height / 2);
		}
		await page.mouse.up();
		await expect(dialog.getByLabel("Entité 1")).toHaveValue(artists.claire.name);
		await dialog.getByRole("button", { name: "Enregistrer" }).click();
		await expect(dialog).not.toBeVisible();

		// by category, then in the form's order; only the main credits
		await expect(team(page).locator("h4")).toHaveText(["Écriture", "Mise en scène"]);
		await expect(team(page).locator("li")).toHaveText([
			"Texte : William Shakespeare",
			artists.claire.name,
			artists.alice.name,
		]);
		const production = page.locator(".creative-team", { has: page.getByRole("heading", { name: /Production/ }) });
		await expect(production.locator("li")).toHaveText(["Royal Shakespeare Company"]);
		await team(page).getByRole("button", { name: "Toute l'équipe" }).click();
		await expect(team(page).locator("li")).toHaveText([
			"Texte : William Shakespeare",
			artists.claire.name,
			artists.alice.name,
			`Assistant à la mise en scène : ${artists.bob.name}`,
		]);

		// edit: the form opens in display order; a credit removed, a label changed
		await page.reload();
		await page.getByRole("button", { name: "Modifier : Équipe artistique" }).click();
		await expect(dialog.getByLabel("Entité 2")).toHaveValue(artists.claire.name);
		await expect(dialog.getByLabel("Libellé 1")).toHaveValue("Texte");
		await dialog.locator("tbody tr").nth(3).getByRole("button", { name: "Supprimer" }).click();
		await dialog.getByLabel("Libellé 1").fill("Pièce");
		await dialog.getByRole("button", { name: "Enregistrer" }).click();
		await expect(dialog).not.toBeVisible();
		await expect(team(page).getByRole("button", { name: "Toute l'équipe" })).toHaveCount(0);
		await expect(team(page).locator("li")).toHaveText([
			"Pièce : William Shakespeare",
			artists.claire.name,
			artists.alice.name,
		]);
	});

	test("a credit needs an entity", async ({ page }) => {
		await openSpectacle(page, spectacles.hamlet);
		await page.getByRole("button", { name: "Modifier : Équipe artistique" }).click();
		const dialog = page.getByRole("dialog", { name: "Équipe artistique" });
		await addCredit(page, dialog, { category: "Lumières", search: "ali", pick: artists.alice.name });
		await dialog.locator("tbody .search-select-clear").click();
		await dialog.getByRole("button", { name: "Enregistrer" }).click();
		await expect(dialog.getByText("Chaque crédit doit avoir une entité.")).toBeVisible();
		await expect(dialog).toBeVisible();
	});
});
