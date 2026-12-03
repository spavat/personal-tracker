import { expect, test } from "../fixtures";

const currentYear = new Date().getFullYear();

test.describe("Reports", () => {
	test("the module opens on the data page of the current year, the submenu leads to the wrapped page", async ({
		page,
	}) => {
		await page.goto("/reports");
		await expect(page).toHaveURL(`/reports/data/${currentYear}`);
		await expect(page.getByRole("heading", { name: "Lecture / Livres" })).toBeVisible();

		await page.locator(".menu").getByRole("link", { name: "Wrapped" }).click();
		await expect(page).toHaveURL(`/reports/wrapped/${currentYear}`);
		await expect(page.getByRole("heading", { name: `Année ${currentYear}` })).toBeVisible();
	});

	test("the year selector changes the year in the URL", async ({ page }) => {
		await page.goto("/reports/data/2025");
		await expect(page.getByRole("heading", { name: "Année 2025" })).toBeVisible();
		await page.getByRole("button", { name: "Go to next" }).click();
		await expect(page).toHaveURL("/reports/data/2026");

		await page.goto("/reports/wrapped/2025");
		await expect(page.getByRole("heading", { name: "Année 2025" })).toBeVisible();
		await page.getByRole("button", { name: "Go to previous" }).click();
		await expect(page).toHaveURL("/reports/wrapped/2024");
		await expect(page.getByRole("heading", { name: "Année 2024" })).toBeVisible();
	});
});
