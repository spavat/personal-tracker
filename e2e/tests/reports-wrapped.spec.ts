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

	test("the broadcast posts sum up the year's time, and the 3 download as 1080×1350 PNGs", async ({ page }) => {
		// Mock Tube heard in 2025 already: not new in 2026
		await queryDb(
			`INSERT INTO broadcast.view (episode_id, date) VALUES ('5a00bdfc-ac2b-4129-8eb5-23a6dbd54e37', '2025-06-01')`,
		);
		try {
			await page.goto("/reports/wrapped/2026");

			// 2026: Tour de France 250 min, Mock Podcast 40 + 30 (watched), The Great Show 2 × 30, Mock Tube 20 + 15
			const summary = page.locator(".broadcast-summary");
			await expect(summary.locator(".key-figure").first()).toHaveText("7heures");
			await expect(summary.locator(".key-figure").nth(1)).toHaveText("7épisodes");
			await expect(summary.locator(".key-figure").nth(2)).toHaveText("4émissionsdont 3 nouvelles");
			await expect(summary.locator(".shares-legend")).toHaveText(
				"Télévision 60 %Podcast 17 %Sans type 14 %YouTube 8 %",
			);
			await expect(summary.locator(".months h3")).toHaveText("Par mois · pic en juillet");
			await expect(summary.locator(".month-bar.busiest")).toHaveCount(1);
			await expect(summary.locator(".bar-row")).toHaveText(["Sport60 %", "Science17 %", "Tech8 %", "Tuto4 %"]);

			// no picture in the seed: their names
			const posts = page.locator(".theme-broadcast.posters-post");
			await expect(posts.first()).toContainText("Top émissions");
			await expect(posts.first().locator(".cover")).toHaveText([
				"Tour de France",
				"Mock Podcast",
				"The Great Show",
				"Mock Tube",
			]);
			await expect(posts.first().locator(".rank-badge")).toHaveText(["#1", "#2", "#3", "#4"]);
			await expect(posts.first().locator(".count-badge")).toHaveText(["4 h", "1 h", "1 h", "35 min"]);
			await expect(posts.nth(1)).toContainText("Découvertes");
			await expect(posts.nth(1).locator(".cover")).toHaveText([
				"Tour de France",
				"Mock Podcast",
				"The Great Show",
			]);

			const broadcastPosts = page.locator(".wrapped-posts").filter({ has: page.locator(".theme-broadcast") });
			for (const [index, frame] of (await broadcastPosts.locator(".wrapped-post-frame").all()).entries()) {
				const downloading = page.waitForEvent("download");
				await frame.getByRole("button", { name: "Télécharger" }).click();
				const download = await downloading;
				expect(download.suggestedFilename()).toBe(`wrapped-2026-emissions-${index + 1}.png`);
				const path = test.info().outputPath(download.suggestedFilename());
				await download.saveAs(path);
				expect(await pngSize(path)).toEqual({ width: 1080, height: 1350 });
			}
		} finally {
			await resetDb();
		}
	});

	test("the button at the bottom downloads every post of the page", async ({ page }) => {
		await page.goto("/reports/wrapped/2026");
		await expect(page.locator(".wrapped-post")).toHaveCount(9);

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
				"wrapped-2026-emissions-1.png",
				"wrapped-2026-emissions-2.png",
				"wrapped-2026-emissions-3.png",
			]);
		await expect(page.getByRole("button", { name: "Télécharger tous les posts" })).toBeEnabled();
	});

	test("a year without reading, show or broadcast says so", async ({ page }) => {
		await page.goto("/reports/wrapped/2010");
		await expect(page.getByText("Aucune lecture en 2010.")).toBeVisible();
		await expect(page.getByText("Aucun spectacle en 2010.")).toBeVisible();
		await expect(page.getByText("Aucune émission en 2010.")).toBeVisible();
	});
});
