import { expect, type Page, test } from "@playwright/test";

const translations = (page: Page) => {
  const files: string[] = [];
  page.on("request", (r) => {
    const file = /\/assets\/((?:[\w-]+\.)?(?:es|pt))-/.exec(r.url())?.[1];
    if (file) files.push(file);
  });
  return files;
};
async function capture(page: Page, name: string) {
  if (process.env.LANGUAGE_CAPTURES)
    await page.screenshot({ path: `${process.env.LANGUAGE_CAPTURES}/${name}.png` });
}
/** No text may widen the page on the narrowest phone. */
const fits = (page: Page) =>
  expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
    .toBeLessThanOrEqual(0);

test.describe("on a Brazilian phone", () => {
  test.use({ locale: "pt-BR", viewport: { width: 320, height: 568 } });
  test("everything starts in Portuguese, downloads only Portuguese and can be changed", async ({
    page,
  }) => {
    const files = translations(page);
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    await expect(page.getByTestId("tab-games")).toHaveText("Jogos");
    await expect(page.locator(".home__title")).toBeVisible();
    await fits(page);
    await capture(page, "home-pt");
    await page.goto("/games/chess");
    await expect(page.getByTestId("pregame-title")).toHaveText("Xadrez");
    await page.goto("/games/chess/play/local");
    await expect(page.getByTestId("match")).toHaveAttribute("data-phase", "playing", {
      timeout: 12000,
    });
    await expect(page.locator(".duo-match")).toContainText("Vez de Vermelho");
    const match = await page.locator(".duo-split__surface").evaluate((el) => el.scrollWidth);
    expect(match).toBeLessThanOrEqual(320);
    await capture(page, "chess-pt");
    expect(files.length).toBeGreaterThan(3);
    expect(files.filter((file) => file.endsWith("es"))).toEqual([]);

    await page.goto("/settings");
    await expect(page.locator("h1")).toHaveText("Ajustes");
    await fits(page);
    await capture(page, "settings-pt");
    await page.getByTestId("settings-language").click();
    await page.getByTestId("language-es").click();
    await expect(page.locator("h1")).toHaveText("Idioma");
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(page.getByTestId("language-es")).toHaveAttribute("aria-pressed", "true");
    await capture(page, "language-es");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await page.getByTestId("language-en").click();
    await expect(page.locator("h1")).toHaveText("Language");
    await page.getByTestId("language-auto").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  });
});

test("an English phone downloads no translations", async ({ page }) => {
  const files = translations(page);
  await page.goto("/games/chess/play/local");
  await expect(page.getByTestId("match")).toHaveAttribute("data-phase", "playing", {
    timeout: 12000,
  });
  expect(files).toEqual([]);
});

test("English stays when a translation cannot be downloaded", async ({ browser }) => {
  const page = await browser.newPage({ locale: "es-MX" });
  await page.route(/\/assets\/[\w-]+\.es-/, (route) => route.abort());
  await page.goto("/");
  await expect(page.getByTestId("tab-games")).toHaveText("Games");
  await expect(page.locator("#release")).toBeHidden();
  await page.close();
});
