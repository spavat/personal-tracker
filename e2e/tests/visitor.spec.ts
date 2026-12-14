import { expect, queryDb, resetDb, SEED, test } from "../fixtures";

// the server, behind the front proxy (relative to the worker's baseURL)
const API = "/api";
const { artists, spectacles, performances } = SEED.show;
const { mockPodcast, mockTube } = SEED.broadcast;
const { discovery, genres: musicGenres } = SEED.music;
const { alice } = SEED.book;
const ALICE_READING_ID = "0883b913-75f8-4cf2-83b2-a9b832a9311e";
const { onePiece } = SEED.comic;
const ONE_PIECE_EDITION_ID = "7a6473b8-0000-4000-8000-000000000001";
const ONE_PIECE_READING_ID = "3b899ee1-bbc4-4472-b92a-3a58a7ada5f2";
const { hollow } = SEED.game;
const HOLLOW_PLAY_ID = "f9593ea1-994b-474d-b6e4-06c3a6c1ae1e";

test.describe("anonymous visitor", () => {
	test("only sees the public home page", async ({ page }) => {
		await page.goto("/");
		await expect(page.getByText("Bienvenue sur Personal Tracker")).toBeVisible();
		await expect(page.getByRole("link", { name: "Se connecter" })).toBeVisible();
		await expect(page.getByRole("link", { name: "Spectacle" })).toBeVisible();
		await expect(page.getByRole("link", { name: "Musique" })).toBeVisible();
		await expect(page.getByRole("link", { name: "Livre" })).toBeVisible();
		await expect(page.getByRole("link", { name: "BD & Manga" })).toBeVisible();
		await expect(page.getByRole("link", { name: "Jeux" })).toBeVisible();
		await expect(page.getByRole("link", { name: "Argent" })).toHaveCount(0);
		await expect(page.getByRole("link", { name: "Dashboard" })).toHaveCount(0);
	});

	test("is sent back home from a private page", async ({ page }) => {
		await page.goto("/sport/list");
		await expect(page).toHaveURL("/");
		await page.goto("/dashboard");
		await expect(page).toHaveURL("/");
	});

	test("gets a 401 from private and write endpoints", async ({ request }) => {
		expect((await request.get(`${API}/context-tags`)).status()).toBe(401);
		expect((await request.delete(`${API}/context-tags/some-id`)).status()).toBe(401);
	});

	test("cannot log in with a wrong password", async ({ page }) => {
		await page.goto("/login");
		await page.getByLabel("Email").fill("owner@test.local");
		await page.getByLabel("Mot de passe").fill("wrong");
		await page.getByRole("button", { name: "Se connecter" }).click();
		await expect(page.getByText("Email ou mot de passe incorrect")).toBeVisible();
	});

	test.describe("shows (read only)", () => {
		test("lists without add, edit or delete buttons", async ({ page }) => {
			await page.goto("/shows/places");
			await expect(page.getByRole("link", { name: "Théâtre du Châtelet" })).toBeVisible();
			await expect(page.getByRole("columnheader", { name: "Actions" })).toHaveCount(0);
			await expect(page.getByTitle("Ajouter un lieu")).toHaveCount(0);
			await expect(page.getByTitle("Modifier")).toHaveCount(0);
		});

		test("details without edit buttons", async ({ page }) => {
			await page.goto(`/shows/spectacles/${spectacles.miserablesParis.id}`);
			await expect(page.getByRole("heading", { name: spectacles.miserablesParis.name })).toBeVisible();
			await expect(page.getByTitle("Ajouter une représentation")).toHaveCount(0);

			await page.goto(`/shows/performances/${performances.paris2025}`);
			await expect(page.getByRole("heading", { name: spectacles.miserablesParis.name })).toBeVisible();
			await expect(page.getByTitle("Modifier")).toHaveCount(0);
			await expect(page.getByRole("button", { name: "Editer le casting" })).toHaveCount(0);
		});

		for (const url of [
			`/entities/${artists.alice.id}/edit`,
			"/entities/merge",
			`/shows/performances/${performances.paris2025}/casting`,
			`/shows/performances/${performances.paris2025}/delete`,
			"/shows/history/2026/add",
		]) {
			test(`is sent back home from ${url}`, async ({ page }) => {
				await page.goto(url);
				await expect(page).toHaveURL("/");
			});
		}

		test("reads the public endpoints but cannot write", async ({ request }) => {
			expect((await request.get(`${API}/show/artists/${artists.alice.id}`)).status()).toBe(200);
			expect((await request.get(`${API}/show/performances/${performances.paris2025}`)).status()).toBe(200);
			expect((await request.get(`${API}/show/report?from=2026-01-01&to=2026-12-31`)).status()).toBe(200);
			expect((await request.post(`${API}/entities`, { data: { kind: "person", name: "Intrus" } })).status()).toBe(
				401,
			);
			expect(
				(
					await request.put(`${API}/entities/${artists.alice.id}`, {
						data: { kind: "person", name: "Intrus" },
					})
				).status(),
			).toBe(401);
			expect((await request.delete(`${API}/show/performances/${performances.paris2025}`)).status()).toBe(401);
		});
	});

	test.describe("broadcast (read only)", () => {
		test("list without add or edit buttons, and no Sync Podcast", async ({ page }) => {
			await page.goto("/");
			await page.getByRole("link", { name: "Émissions" }).click();
			await expect(page).toHaveURL(/\/broadcast\/history\/\d{4}-\d{2}$/);
			await expect(page.getByRole("link", { name: "Sync Podcast" })).toHaveCount(0);
			await expect(page.getByRole("link", { name: "Review Tag" })).toHaveCount(0);

			await page.goto("/broadcast/list");
			await expect(page.getByRole("link", { name: mockPodcast.name })).toBeVisible();
			await expect(page.getByRole("columnheader", { name: "Actions" })).toHaveCount(0);
			await expect(page.getByRole("button", { name: "Ajouter un programme" })).toHaveCount(0);
			await expect(page.getByTitle("Modifier")).toHaveCount(0);
		});

		test("history and details without add, edit or delete buttons", async ({ page }) => {
			await page.goto("/broadcast/history/2026-10");
			await expect(page.getByRole("link", { name: mockPodcast.name, exact: true })).toBeVisible();
			await expect(page.getByRole("button", { name: "Ajouter un programme" })).toHaveCount(0);

			await page.goto(`/broadcast/${mockPodcast.id}`);
			await expect(page.getByRole("heading", { name: mockPodcast.name })).toBeVisible();
			await expect(page.getByText("Podcast épisode 0")).toBeVisible();
			await expect(page.getByTitle("Modifier")).toHaveCount(0);
			await expect(page.getByTitle("Supprimer")).toHaveCount(0);
			await expect(page.getByTitle("Ajouter un épisode")).toHaveCount(0);
			await page.keyboard.press("Control+Shift+N");
			await expect(page.getByRole("dialog", { name: "Ajouter épisode" })).toHaveCount(0);
		});

		test("stats are public", async ({ page }) => {
			await page.goto("/broadcast/stats/2026");
			await expect(page).toHaveURL("/broadcast/stats/2026");
			await expect(page.getByRole("heading", { name: "Année 2026" })).toBeVisible();
		});

		for (const url of [
			"/broadcast/sync",
			"/broadcast/review",
			"/broadcast/list/add",
			`/broadcast/list/edit/${mockPodcast.id}`,
			`/broadcast/${mockPodcast.id}/edit`,
			`/broadcast/${mockPodcast.id}/add`,
			"/broadcast/history/2026-10/add",
		]) {
			test(`is sent back home from ${url}`, async ({ page }) => {
				await page.goto(url);
				await expect(page).toHaveURL("/");
			});
		}

		test("reads the public endpoints but cannot write", async ({ request }) => {
			expect((await request.get(`${API}/broadcast/programs`)).status()).toBe(200);
			expect((await request.get(`${API}/broadcast/programs/${mockPodcast.id}`)).status()).toBe(200);
			expect((await request.get(`${API}/broadcast/stats?from=2026-01-01&to=2026-12-31`)).status()).toBe(200);
			expect((await request.get(`${API}/broadcast/sync`)).status()).toBe(401);
			expect((await request.get(`${API}/broadcast/review`)).status()).toBe(401);
			expect((await request.get(`${API}/broadcast/latest/${mockPodcast.id}`)).status()).toBe(401);
			expect((await request.get(`${API}/broadcast/extract?url=https://example.com`)).status()).toBe(401);
			expect(
				(await request.post(`${API}/broadcast/programs`, { data: { program: { name: "Intrus" } } })).status(),
			).toBe(401);
			expect(
				(
					await request.delete(`${API}/broadcast/programs/${mockPodcast.id}/episodes/${mockPodcast.id}`)
				).status(),
			).toBe(401);
		});

		test.describe("private program", () => {
			test.beforeEach(() => queryDb("UPDATE broadcast.program SET private = true WHERE id = $1", [mockTube.id]));
			test.afterEach(resetDb);

			test("is hidden from the list, the history and the search", async ({ page, request }) => {
				await page.goto("/broadcast/list");
				await expect(page.getByRole("link", { name: mockPodcast.name })).toBeVisible();
				await expect(page.getByRole("link", { name: mockTube.name })).toHaveCount(0);

				await page.goto("/broadcast/history/2026-10");
				await expect(page.getByRole("link", { name: mockPodcast.name, exact: true })).toBeVisible();
				await expect(page.getByRole("link", { name: mockTube.name, exact: true })).toHaveCount(0);

				const search = await (await request.get(`${API}/broadcast/programs?search=tube`)).json();
				expect(search).toEqual([]);
			});

			test("its episodes' links are hidden, and their own links not found", async ({ page, request }) => {
				const episodeOf = async (programId: string) =>
					(await queryDb("SELECT id FROM broadcast.episode WHERE program_id = $1 LIMIT 1", [programId]))[0]
						.id;
				const [publicEpisode, privateEpisode] = [await episodeOf(mockPodcast.id), await episodeOf(mockTube.id)];
				await queryDb(
					`INSERT INTO core.link (from_node_id, to_node_id, label) VALUES ($1, $3, 'sujet'), ($2, $3, 'critique')`,
					[publicEpisode, privateEpisode, alice.id],
				);

				await page.goto(`/book/book/${alice.id}`);
				await expect(page.locator(".node-links li")).toHaveCount(1);
				await expect(page.locator(".node-links li")).toContainText("sujet");
				expect((await request.get(`${API}/nodes/${privateEpisode}/links`)).status()).toBe(404);
			});

			test("is not found by id", async ({ request }) => {
				expect((await request.get(`${API}/broadcast/programs/${mockTube.id}`)).status()).toBe(404);
			});

			test("its host is left out of the directory", async ({ request }) => {
				const [{ id: mockTuber }] = await queryDb(`SELECT id FROM core.entity WHERE name = 'Mock Tuber'`);
				const names = (await (await request.get(`${API}/entities/directory`)).json()).map(
					(entity: { name: string }) => entity.name,
				);
				expect(names).toContain("Pod Caster");
				expect(names).not.toContain("Mock Tuber");
				expect((await request.get(`${API}/entities/directory/${mockTuber}`)).status()).toBe(404);
				const credits = await (await request.get(`${API}/broadcast/entities/${mockTuber}`)).json();
				expect(credits).toEqual({ programs: [], episodes: [] });
			});

			test("is left out of the stats", async ({ request }) => {
				const stats = await (await request.get(`${API}/broadcast/stats?from=2026-01-01&to=2026-12-31`)).json();
				const names = stats.programs.map((p: { name: string }) => p.name);
				expect(names).toContain(mockPodcast.name);
				expect(names).not.toContain(mockTube.name);
			});
		});
	});

	test.describe("directory (read only)", () => {
		test("lists the credited entities and opens one, without edit", async ({ page }) => {
			await page.goto("/");
			await page.getByRole("link", { name: "Répertoire" }).click();
			await expect(page).toHaveURL("/entities");
			await expect(page.getByRole("link", { name: artists.bob.name })).toBeVisible();
			// credited nowhere: only the owner sees her
			await expect(page.getByRole("link", { name: artists.claire.name })).toHaveCount(0);
			// the merge is the owner's
			await expect(page.getByRole("link", { name: "Fusionner" })).toHaveCount(0);

			await page.getByRole("link", { name: artists.bob.name }).click();
			await expect(page.getByRole("heading", { name: artists.bob.name })).toBeVisible();
			await expect(page.getByRole("heading", { name: "Représentations" })).toBeVisible();
			await expect(page.getByRole("button", { name: "Modifier" })).toHaveCount(0);
		});

		test("an entity credited nowhere is not found", async ({ request }) => {
			expect((await request.get(`${API}/entities/directory/${artists.claire.id}`)).status()).toBe(404);
		});
	});

	test.describe("music (read only)", () => {
		test("history and list without add, edit or delete buttons", async ({ page }) => {
			await page.goto("/");
			await page.getByRole("link", { name: "Musique" }).click();
			await expect(page).toHaveURL(/\/music\/history\/\d{4}-\d{2}$/);

			await page.goto("/music/history/2026-10");
			await expect(page.locator(".card_item").filter({ hasText: discovery.album })).toBeVisible();
			await expect(page.getByRole("button", { name: "Ajouter une écoute" })).toHaveCount(0);

			await page.goto("/music/list/2026-10");
			await expect(page.getByText(`${discovery.artist} - ${discovery.album}`)).toBeVisible();
			await expect(page.getByRole("columnheader", { name: "Actions" })).toHaveCount(0);
			await expect(page.getByRole("button", { name: "Ajouter une écoute" })).toHaveCount(0);
			await expect(page.getByTitle("Modifier")).toHaveCount(0);
			await expect(page.getByTitle("Supprimer")).toHaveCount(0);
			await page.keyboard.press("Control+Shift+N");
			await expect(page.getByRole("dialog", { name: "Ajouter une écoute" })).toHaveCount(0);
		});

		test("album page without edit or delete buttons", async ({ page }) => {
			await page.goto("/music/list/2026-10");
			await page.getByRole("link", { name: discovery.album, exact: true }).click();
			await expect(page).toHaveURL(/\/music\/album\/[0-9a-f-]{36}$/);
			await expect(page.getByRole("heading", { name: discovery.album, level: 2 })).toBeVisible();
			await expect(page.locator("table.listenings tbody tr")).toHaveCount(1);
			await expect(page.getByRole("columnheader", { name: "Actions" })).toHaveCount(0);
			await expect(page.getByTitle("Modifier")).toHaveCount(0);
			await expect(page.getByTitle("Supprimer")).toHaveCount(0);

			await page.goto(`${new URL(page.url()).pathname}/edit?returnTo=/`);
			await expect(page).toHaveURL("/");
		});

		test("search opens the album page, without new listening button", async ({ page }) => {
			await page.goto("/music/list/2026-10");
			await expect(page.getByText(`${discovery.artist} - ${discovery.album}`)).toBeVisible();
			await page.keyboard.press("Control+Shift+F");
			await page.getByPlaceholder("Recherche").fill(discovery.album);
			const result = page.locator(".search .result-item").first();
			await expect(result).toBeVisible();
			await expect(result.getByRole("button", { name: "Nouvelle écoute" })).toHaveCount(0);
			await result.click();
			await expect(page.getByRole("heading", { name: discovery.album, level: 2 })).toBeVisible();
		});

		test("has no Genres submenu", async ({ page }) => {
			await page.goto("/music/history/2026-10");
			await expect(page.getByRole("link", { name: "Liste" })).toBeVisible();
			await expect(page.getByRole("link", { name: "Genres" })).toHaveCount(0);
		});

		test("stats are public", async ({ page }) => {
			await page.goto("/music/stats/2026");
			await expect(page).toHaveURL("/music/stats/2026");
			await expect(page.getByText("Albums / EPs")).toBeVisible();
		});

		for (const url of [
			"/music/history/2026-10/add",
			"/music/list/2026-10/add",
			`/music/list/2026-10/${discovery.id}/edit`,
			`/music/list/2026-10/${discovery.id}/delete`,
			"/music/stats/2026/add",
			"/music/genres",
			"/music/genres/add",
			`/music/genres/edit/${musicGenres.rock.id}`,
			`/music/genres/delete/${musicGenres.rock.id}`,
		]) {
			test(`is sent back home from ${url}`, async ({ page }) => {
				await page.goto(url);
				await expect(page).toHaveURL("/");
			});
		}

		test("reads the public endpoints but cannot write", async ({ request }) => {
			expect((await request.get(`${API}/music/listenings?from=2026-10-01&to=2026-10-31`)).status()).toBe(200);
			expect((await request.get(`${API}/music/albums?search=radio`)).status()).toBe(200);
			expect((await request.get(`${API}/music/listenings/${discovery.id}`)).status()).toBe(200);
			expect((await request.get(`${API}/music/genres`)).status()).toBe(401);
			expect((await request.get(`${API}/music/stats?from=2026-01-01&to=2026-12-31`)).status()).toBe(200);
			expect((await request.get(`${API}/music/stats/fortnight`)).status()).toBe(200);
			expect((await request.get(`${API}/music/report?from=2026-01-01&to=2026-12-31`)).status()).toBe(200);
			expect((await request.post(`${API}/music/listenings`, { data: { album: "Intrus" } })).status()).toBe(401);
			expect((await request.delete(`${API}/music/listenings/${discovery.id}`)).status()).toBe(401);
			expect((await request.post(`${API}/music/genres`, { data: { name: "Intrus" } })).status()).toBe(401);
			expect((await request.delete(`${API}/music/genres/${musicGenres.rock.id}`)).status()).toBe(401);
		});
	});

	test.describe("reading book (read only)", () => {
		test("history and list without add buttons", async ({ page }) => {
			await page.goto("/");
			await page.getByRole("link", { name: "Livre" }).click();
			await expect(page).toHaveURL(/\/book\/history\/\d{4}$/);

			await page.goto("/book/history/2026");
			await expect(page.getByRole("link", { name: alice.book })).toBeVisible();
			await expect(page.getByRole("button", { name: "Ajouter un livre" })).toHaveCount(0);

			await page.goto("/book/list");
			await expect(page.getByRole("link", { name: alice.book })).toBeVisible();
			await expect(page.getByRole("columnheader", { name: "Actions" })).toHaveCount(0);
			await expect(page.getByRole("button", { name: "Ajouter un livre" })).toHaveCount(0);
		});

		test("details without edit buttons", async ({ page }) => {
			await page.goto(`/book/book/${alice.id}`);
			await expect(page.getByRole("heading", { name: alice.book })).toBeVisible();
			await expect(page.getByText("Statut : complete")).toBeVisible();
			await expect(page.getByTitle("Modifier")).toHaveCount(0);
			await expect(page.getByRole("button", { name: "+ Commencer une lecture" })).toHaveCount(0);
			await expect(page.getByTitle("Activer la saisie rapide")).toHaveCount(0);
		});

		test.describe("in-progress reading", () => {
			test.beforeEach(() =>
				queryDb("UPDATE book.reading SET status = 'in-progress' WHERE id = $1", [ALICE_READING_ID]),
			);
			test.afterEach(resetDb);

			test("is shown read only", async ({ page }) => {
				await page.goto(`/book/book/${alice.id}`);
				await expect(page.getByText("Statut : in-progress")).toBeVisible();
				await expect(page.getByText("I: Down the Rabbit-Hole : 05/02/2026")).toBeVisible();
				await expect(page.getByRole("combobox")).toHaveCount(0);
				await expect(page.getByRole("button", { name: "Enregistrer" })).toHaveCount(0);
				await expect(page.getByRole("button", { name: "Supprimer" })).toHaveCount(0);
				await expect(page.getByRole("button", { name: "Ajouter un contexte" })).toHaveCount(0);
			});
		});

		test.describe("series and authors", () => {
			const SERIES_ID = "6b1d6a52-0c3e-4f5e-9d8a-2f4c1e7b9a01";
			test.beforeEach(async () => {
				await queryDb("INSERT INTO core.node (id, type, label) VALUES ($1, 'book_series', 'Wonderland')", [
					SERIES_ID,
				]);
				await queryDb("INSERT INTO book.series (id, title) VALUES ($1, 'Wonderland')", [SERIES_ID]);
				await queryDb(
					"INSERT INTO book.series_item (series_id, position, position_label, book_id) VALUES ($1, 1, '1', $2)",
					[SERIES_ID, alice.id],
				);
			});
			test.afterEach(resetDb);

			test("series list and page without owner buttons", async ({ page }) => {
				await page.goto("/book/history/2026");
				await page.locator(".menu").getByRole("link", { name: "Séries" }).click();
				await expect(page).toHaveURL("/book/series");
				await expect(page.getByTitle("Ajouter une série")).toHaveCount(0);

				await page.getByRole("link", { name: "Wonderland", exact: true }).click();
				await expect(page).toHaveURL(`/book/series/${SERIES_ID}`);
				await expect(page.getByRole("link", { name: alice.book })).toBeVisible();
				await expect(page.getByTitle("Modifier")).toHaveCount(0);
				await expect(page.getByTitle("Supprimer")).toHaveCount(0);
			});

			test("an author's entity page without owner buttons", async ({ page }) => {
				await page.goto(`/book/book/${alice.id}`);
				await page.locator(".details .general").getByRole("link", { name: "Lewis Carroll" }).click();
				await expect(page).toHaveURL(/\/entities\/[0-9a-f-]{36}$/);
				await expect(page.getByRole("link", { name: alice.book })).toBeVisible();
				await expect(page.getByTitle("Modifier")).toHaveCount(0);
			});
		});

		for (const url of [
			"/book/list/add",
			"/book/history/2026/add",
			`/book/book/${alice.id}/edit`,
			`/book/book/${alice.id}/model/add`,
			"/book/series/add",
			`/book/series/${ALICE_READING_ID}/edit`,
			`/book/series/${ALICE_READING_ID}/delete`,
			`/book/book/${alice.id}/reading/${ALICE_READING_ID}/delete`,
		]) {
			test(`is sent back home from ${url}`, async ({ page }) => {
				await page.goto(url);
				await expect(page).toHaveURL("/");
			});
		}

		test("reads the public endpoints but cannot write", async ({ request }) => {
			expect((await request.get(`${API}/book/books`)).status()).toBe(200);
			expect((await request.get(`${API}/book/books/${alice.id}`)).status()).toBe(200);
			expect((await request.get(`${API}/book/entities/${artists.alice.id}`)).status()).toBe(200);
			expect((await request.get(`${API}/book/series`)).status()).toBe(200);
			expect((await request.post(`${API}/book/series`, { data: { title: "Intrus", books: [] } })).status()).toBe(
				401,
			);
			expect((await request.delete(`${API}/book/series/${ALICE_READING_ID}`)).status()).toBe(401);
			// the entities are only listed for the forms
			expect((await request.get(`${API}/entities?kind=person`)).status()).toBe(401);
			expect((await request.get(`${API}/book/report?from=2026-01-01&to=2026-12-31`)).status()).toBe(200);
			expect((await request.post(`${API}/book/books`, { data: { book: "Intrus" } })).status()).toBe(401);
			// any uuid as edition: the login is checked before the edition is looked for
			const editionUrl = `${API}/book/books/${alice.id}/editions/${ALICE_READING_ID}`;
			expect((await request.post(`${editionUrl}/readings`)).status()).toBe(401);
			expect((await request.post(`${API}/book/books/${alice.id}/editions`, { data: {} })).status()).toBe(401);
			expect((await request.delete(editionUrl)).status()).toBe(401);
			expect((await request.post(`${API}/book/books/${alice.id}/models`, { data: {} })).status()).toBe(401);
			expect((await request.delete(`${API}/book/books/${alice.id}/models/${ALICE_READING_ID}`)).status()).toBe(
				401,
			);
			expect((await request.delete(`${API}/book/books/${alice.id}/readings/${ALICE_READING_ID}`)).status()).toBe(
				401,
			);
		});
	});

	test.describe("comic (read only)", () => {
		test("history and list without add or edit buttons", async ({ page }) => {
			await page.goto("/");
			await page.getByRole("link", { name: "BD & Manga" }).click();
			await expect(page).toHaveURL(/\/comic\/history\/\d{4}$/);

			await page.goto("/comic/history/2026");
			await expect(page.getByRole("link", { name: onePiece.title })).toBeVisible();
			await expect(page.getByRole("button", { name: "Ajouter une œuvre" })).toHaveCount(0);

			await page.goto("/comic/list");
			await expect(page.getByRole("link", { name: onePiece.title })).toBeVisible();
			await expect(page.getByRole("columnheader", { name: "Actions" })).toHaveCount(0);
			await expect(page.getByRole("button", { name: "Ajouter une œuvre" })).toHaveCount(0);
			await expect(page.getByTitle("Modifier")).toHaveCount(0);
		});

		test("details without add, edit or delete buttons", async ({ page }) => {
			await page.goto(`/comic/work/${onePiece.id}`);
			await expect(page.getByRole("heading", { name: onePiece.title })).toBeVisible();
			await expect(page.locator("table.readings tbody tr").first()).toBeVisible();
			await expect(page.getByRole("columnheader", { name: "Actions" })).toHaveCount(0);
			for (const title of [
				"Modifier l'œuvre",
				"Ajouter une édition",
				"Modifier l'édition",
				"Supprimer l'édition",
				"Ajouter le suivant",
				"Modifier la lecture",
				"Supprimer la lecture",
				"Ajouter une lecture",
			]) {
				await expect(page.getByTitle(title)).toHaveCount(0);
			}
			await page.keyboard.press("Control+Shift+N");
			await expect(page).toHaveURL(`/comic/work/${onePiece.id}`);
		});

		test.describe("series", () => {
			const SERIES_ID = "8c2e7b63-1d4f-4a6f-8e9b-3a5d2f8c0b12";
			test.beforeEach(async () => {
				await queryDb("INSERT INTO core.node (id, type, label) VALUES ($1, 'comic_series', 'Mangas')", [
					SERIES_ID,
				]);
				await queryDb("INSERT INTO comic.series (id, title) VALUES ($1, 'Mangas')", [SERIES_ID]);
				await queryDb(
					"INSERT INTO comic.series_item (series_id, position, position_label, work_id) VALUES ($1, 1, '1', $2)",
					[SERIES_ID, onePiece.id],
				);
			});
			test.afterEach(resetDb);

			test("series list and page without owner buttons", async ({ page }) => {
				await page.goto("/comic/list");
				await page.locator(".menu").getByRole("link", { name: "Séries" }).click();
				await expect(page).toHaveURL("/comic/series");
				await expect(page.getByTitle("Ajouter une série")).toHaveCount(0);

				await page.getByRole("link", { name: "Mangas", exact: true }).click();
				await expect(page).toHaveURL(`/comic/series/${SERIES_ID}`);
				await expect(page.getByRole("link", { name: onePiece.title })).toBeVisible();
				await expect(page.getByTitle("Modifier")).toHaveCount(0);
				await expect(page.getByTitle("Supprimer")).toHaveCount(0);
			});

			for (const url of [
				"/comic/series/add",
				`/comic/series/${SERIES_ID}/edit`,
				`/comic/series/${SERIES_ID}/delete`,
			]) {
				test(`is sent back home from ${url}`, async ({ page }) => {
					await page.goto(url);
					await expect(page).toHaveURL("/");
				});
			}

			test("reads the series endpoints but cannot write", async ({ request }) => {
				const series = `${API}/comic/series`;
				expect((await request.get(series)).status()).toBe(200);
				expect((await request.get(`${series}/${SERIES_ID}`)).status()).toBe(200);
				expect((await request.post(series, { data: { title: "Intrus", items: [] } })).status()).toBe(401);
				expect((await request.delete(`${series}/${SERIES_ID}`)).status()).toBe(401);
			});
		});

		for (const url of [
			"/comic/list/add",
			`/comic/list/${onePiece.id}/edit`,
			"/comic/history/2026/add",
			`/comic/work/${onePiece.id}/edit`,
			`/comic/work/${onePiece.id}/edition/add`,
			`/comic/work/${onePiece.id}/edition/${ONE_PIECE_EDITION_ID}/edit`,
			`/comic/work/${onePiece.id}/edition/${ONE_PIECE_EDITION_ID}/delete`,
			`/comic/work/${onePiece.id}/reading/add`,
			`/comic/work/${onePiece.id}/reading/${ONE_PIECE_READING_ID}/edit`,
			`/comic/work/${onePiece.id}/reading/${ONE_PIECE_READING_ID}/delete`,
		]) {
			test(`is sent back home from ${url}`, async ({ page }) => {
				await page.goto(url);
				await expect(page).toHaveURL("/");
			});
		}

		test("reads the public endpoints but cannot write", async ({ request }) => {
			const works = `${API}/comic/works`;
			expect((await request.get(works)).status()).toBe(200);
			expect((await request.get(`${works}/${onePiece.id}`)).status()).toBe(200);
			expect((await request.post(works, { data: { work: { title: "Intrus" } } })).status()).toBe(401);
			expect((await request.delete(`${works}/${onePiece.id}/editions/${ONE_PIECE_EDITION_ID}`)).status()).toBe(
				401,
			);
			expect((await request.delete(`${works}/${onePiece.id}/readings/${ONE_PIECE_READING_ID}`)).status()).toBe(
				401,
			);
		});
	});

	test.describe("game (read only)", () => {
		test("history and list without add or edit buttons, and no Fusionner or Intégrations", async ({ page }) => {
			await page.goto("/");
			await page.getByRole("link", { name: "Jeux" }).click();
			await expect(page).toHaveURL(/\/game\/history\/\d{4}$/);
			await expect(page.getByRole("link", { name: "Fusionner" })).toHaveCount(0);
			await expect(page.getByRole("link", { name: "Intégrations" })).toHaveCount(0);

			await page.goto("/game/history/2026");
			await expect(page.getByRole("link", { name: hollow.name })).toBeVisible();
			await expect(page.getByRole("button", { name: "Ajouter une partie" })).toHaveCount(0);

			await page.goto("/game/list");
			await expect(page.getByRole("link", { name: hollow.name })).toBeVisible();
			await expect(page.getByRole("columnheader", { name: "Actions" })).toHaveCount(0);
			await expect(page.getByRole("button", { name: "Ajouter un jeu" })).toHaveCount(0);
			await expect(page.getByTitle("Modifier")).toHaveCount(0);
		});

		test("details without add, edit or delete buttons", async ({ page }) => {
			await page.goto(`/game/details/${hollow.id}`);
			await expect(page.getByRole("heading", { name: hollow.name })).toBeVisible();
			await expect(page.locator("table.plays tbody tr").first()).toBeVisible();
			await expect(page.getByRole("columnheader", { name: "Actions" })).toHaveCount(0);
			await expect(page.getByTitle("Modifier")).toHaveCount(0);
			await expect(page.getByTitle("Supprimer")).toHaveCount(0);
			await expect(page.getByRole("button", { name: "Ajouter une partie" })).toHaveCount(0);
		});

		for (const url of [
			"/game/merge",
			"/game/integrations",
			"/game/list/add",
			`/game/list/${hollow.id}/edit`,
			"/game/history/2026/add",
			`/game/details/${hollow.id}/edit`,
			`/game/details/${hollow.id}/play/add`,
			`/game/details/${hollow.id}/play/${HOLLOW_PLAY_ID}/edit`,
			`/game/details/${hollow.id}/play/${HOLLOW_PLAY_ID}/delete`,
		]) {
			test(`is sent back home from ${url}`, async ({ page }) => {
				await page.goto(url);
				await expect(page).toHaveURL("/");
			});
		}

		test("reads the public endpoints but cannot write or sync", async ({ request }) => {
			expect((await request.get(`${API}/game/games`)).status()).toBe(200);
			expect((await request.get(`${API}/game/games/${hollow.id}`)).status()).toBe(200);
			expect((await request.get(`${API}/game/plays?from=2026-01-01&to=2026-12-31`)).status()).toBe(200);
			expect((await request.post(`${API}/game/games`, { data: { game: { name: "Intrus" } } })).status()).toBe(
				401,
			);
			expect((await request.delete(`${API}/game/games/${hollow.id}/plays/${HOLLOW_PLAY_ID}`)).status()).toBe(401);
			expect((await request.get(`${API}/game/sync/status`)).status()).toBe(401);
			expect((await request.post(`${API}/game/sync/run`)).status()).toBe(401);
			expect(
				(
					await request.post(`${API}/game/sync/merge`, { data: { keepId: hollow.id, removeId: hollow.id } })
				).status(),
			).toBe(401);
		});
	});
});

test.describe("visitor - spectacle creative team", () => {
	test.afterEach(resetDb);

	test("sees the creative team, without the edit button", async ({ page }) => {
		await queryDb(
			`INSERT INTO show.spectacle_creative (spectacle_id, entity_id, category, label, main, "order")
			VALUES ($1, $2, 'direction', NULL, true, 0), ($1, $3, 'direction', 'Assistant', false, 1)`,
			[spectacles.hamlet.id, artists.alice.id, artists.bob.id],
		);
		await page.goto(`/shows/spectacles/${spectacles.hamlet.id}`);
		const team = page.locator(".creative-team");
		await expect(team.locator("li")).toHaveText([artists.alice.name]);
		await expect(team.getByRole("button", { name: /Modifier/ })).toHaveCount(0);
		await team.getByRole("button", { name: "Toute l'équipe" }).click();
		await expect(team.locator("li")).toHaveText([artists.alice.name, `Assistant : ${artists.bob.name}`]);
	});

	test("finds an entity credited only in a creative team in the directory, with its credits", async ({ request }) => {
		const directoryNames = async () =>
			(await (await request.get(`${API}/entities/directory`)).json()).map((e: { name: string }) => e.name);
		// Claire has no show credit in the seed
		expect(await directoryNames()).not.toContain(artists.claire.name);
		await queryDb(
			`INSERT INTO show.spectacle_creative (spectacle_id, entity_id, category, label, main, "order")
			VALUES ($1, $2, 'lighting', NULL, true, 0)`,
			[spectacles.hamlet.id, artists.claire.id],
		);
		expect(await directoryNames()).toContain(artists.claire.name);
		const details = await (await request.get(`${API}/show/artists/${artists.claire.id}`)).json();
		expect(details.creatives).toEqual([
			expect.objectContaining({ category: "lighting", spectacle: { id: spectacles.hamlet.id, name: "Hamlet" } }),
		]);
	});

	test("does not see an empty creative team", async ({ page }) => {
		await page.goto(`/shows/spectacles/${spectacles.hamlet.id}`);
		await expect(page.getByRole("heading", { name: "Représentations" })).toBeVisible();
		await expect(page.locator(".creative-team")).toHaveCount(0);
	});
});

test.describe("visitor - wrapped", () => {
	test("opens the wrapped year only, without the data page nor the downloads", async ({ page }) => {
		// in January, the year just ended
		const today = new Date();
		const year = today.getMonth() === 0 ? today.getFullYear() - 1 : today.getFullYear();

		await page.goto("/");
		await page.getByRole("link", { name: "Reports" }).click();
		await expect(page).toHaveURL(`/reports/wrapped/${year}`);
		await expect(page.locator(".menu")).toHaveText("Wrapped");
		await expect(page.getByRole("heading", { name: "Livres" })).toBeVisible();
		await expect(page.locator(".year-selector")).toHaveCount(0);
		await expect(page.getByRole("button", { name: /Télécharger/ })).toHaveCount(0);

		await page.goto(`/reports/wrapped/${year - 1}`);
		await expect(page).toHaveURL(`/reports/wrapped/${year}`);

		await page.goto("/reports/data");
		await expect(page).toHaveURL("/");
	});

	test.describe("show report", () => {
		test.afterEach(resetDb);

		test("leaves out the future performances and the last week's", async ({ request }) => {
			const performancesCount = async () =>
				(await (await request.get(`${API}/show/report?from=2000-01-01&to=2100-12-31`)).json()).stats
					.performances;
			// the 5 past ones not canceled, not the future one
			expect(await performancesCount()).toBe(5);
			await queryDb("UPDATE show.performance SET date = now() - interval '2 days' WHERE id = $1", [
				performances.hamletSept,
			]);
			expect(await performancesCount()).toBe(4);
		});
	});

	test.describe("broadcast report", () => {
		test.beforeEach(() => queryDb("UPDATE broadcast.program SET private = true WHERE id = $1", [mockTube.id]));
		test.afterEach(resetDb);

		test("leaves out the private programs", async ({ request }) => {
			const report = await (await request.get(`${API}/broadcast/report?from=2026-01-01&to=2026-12-31`)).json();
			const names = report.programs.map((p: { name: string }) => p.name);
			expect(names).toContain(mockPodcast.name);
			expect(names).not.toContain(mockTube.name);
		});
	});
});
