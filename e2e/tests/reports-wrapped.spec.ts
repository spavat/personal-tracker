import { readFile } from "node:fs/promises";

import { expect, queryDb, resetDb, test } from "../fixtures";

// the width and height of a PNG, read from its IHDR chunk
async function pngSize(path: string) {
	const png = await readFile(path);
	return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

test.describe("Reports - Wrapped", () => {
	test("the book posts sum up the year, and the 3 download as 1080×1350 PNGs", async ({ page }) => {
		await page.goto("/reports/wrapped/2026");

		const summary = page.locator(".theme-book.summary");
		// Alice and Roman finished, Little Women abandoned
		await expect(summary.locator(".key-figure").first()).toContainText("2livres terminés");
		await expect(summary).toContainText("et 1 livre abandonné");
		await expect(summary).toContainText("jours de lecture");

		const authors = page.locator(".theme-book.authors li");
		await expect(authors.first()).toContainText("chapitres");

		// the 3 books read, as covers (none in the seed: their titles)
		await expect(page.locator(".theme-book.covers-post")).toContainText("3 livres lus");
		const covers = page.locator(".theme-book .cover-grid");
		await expect(covers.locator(".cover")).toHaveCount(3);
		// each with the language of its reading (Alice read in English)
		await expect(covers.locator(".language-badge")).toHaveCount(3);
		await expect(covers.locator(".cover-item", { hasText: "Alice" }).locator(".language-badge")).toHaveText("EN");

		const bookPosts = page.locator(".wrapped-posts").filter({ has: page.locator(".theme-book") });
		for (const [index, frame] of (await bookPosts.locator(".wrapped-post-frame").all()).entries()) {
			const downloading = page.waitForEvent("download");
			await frame.getByRole("button", { name: "Télécharger" }).click();
			const download = await downloading;
			expect(download.suggestedFilename()).toBe(`wrapped-2026-livres-${index + 1}.png`);
			const path = test.info().outputPath(download.suggestedFilename());
			await download.saveAs(path);
			expect(await pngSize(path)).toEqual({ width: 1080, height: 1350 });
		}
	});

	test("the show posts sum up the year, and the 3 download as 1080×1350 PNGs", async ({ page }) => {
		await page.goto("/reports/wrapped/2026");

		// 2026: Hamlet twice (new), Les Misérables (Paris) once, all in France (the canceled one left out)
		const summary = page.locator(".show-summary");
		await expect(summary.locator(".key-figure").first()).toContainText("2spectacles");
		await expect(summary.locator(".key-figure").nth(1)).toContainText("3représentations");
		await expect(summary).toContainText("dont 1 nouveau");
		await expect(summary.locator(".shares-legend")).toHaveText("France 100 %");

		// no poster in the seed: their names
		const posts = page.locator(".theme-show.posters-post");
		await expect(posts.first()).toContainText("Découverts cette année");
		await expect(posts.first().locator(".cover")).toHaveText(["Hamlet"]);
		await expect(posts.first().locator(".rank-badge")).toHaveCount(0);

		// all time until 2026: the London one (2025) too, 2027 left out
		await expect(posts.nth(1)).toContainText("Depuis toujours");
		const allTime = posts.nth(1).locator(".cover-item");
		await expect(allTime).toHaveCount(3);
		await expect(allTime.first().locator(".rank-badge")).toHaveText("#1");
		await expect(allTime.filter({ hasText: "Londres" }).locator(".count-badge")).toHaveText("×1");

		const showPosts = page.locator(".wrapped-posts").filter({ has: page.locator(".theme-show") });
		for (const [index, frame] of (await showPosts.locator(".wrapped-post-frame").all()).entries()) {
			const downloading = page.waitForEvent("download");
			await frame.getByRole("button", { name: "Télécharger" }).click();
			const download = await downloading;
			expect(download.suggestedFilename()).toBe(`wrapped-2026-spectacles-${index + 1}.png`);
			const path = test.info().outputPath(download.suggestedFilename());
			await download.saveAs(path);
			expect(await pngSize(path)).toEqual({ width: 1080, height: 1350 });
		}
	});

	test("the show summary shares the spectacles by type and ranks their tags", async ({ page }) => {
		await queryDb(`UPDATE show.spectacle SET type = 'theatre', tags = '{shakespeare}' WHERE name = 'Hamlet'`);
		try {
			await page.goto("/reports/wrapped/2026");

			// Hamlet classified, Les Misérables (Paris) not: each counts once
			const summary = page.locator(".show-summary");
			await expect(summary.locator(".shares").nth(1).locator(".shares-legend")).toHaveText(
				"Théâtre 50 %Non classé 50 %",
			);
			await expect(summary.locator(".bar-row")).toHaveText(["Shakespeare50 %"]);
		} finally {
			await resetDb();
		}
	});

	test("the button at the bottom downloads every post of the page", async ({ page }) => {
		await page.goto("/reports/wrapped/2026");
		await expect(page.locator(".wrapped-post")).toHaveCount(6);

		const names: string[] = [];
		page.on("download", (download) => names.push(download.suggestedFilename()));
		await page.getByRole("button", { name: "Télécharger tous les posts" }).click();

		await expect
			.poll(() => names)
			.toEqual([
				"wrapped-2026-livres-1.png",
				"wrapped-2026-livres-2.png",
				"wrapped-2026-livres-3.png",
				"wrapped-2026-spectacles-1.png",
				"wrapped-2026-spectacles-2.png",
				"wrapped-2026-spectacles-3.png",
			]);
		await expect(page.getByRole("button", { name: "Télécharger tous les posts" })).toBeEnabled();
	});

	test("a year without reading or show says so", async ({ page }) => {
		await page.goto("/reports/wrapped/2010");
		await expect(page.getByText("Aucune lecture en 2010.")).toBeVisible();
		await expect(page.getByText("Aucun spectacle en 2010.")).toBeVisible();
	});
});
