import { expect, type Page, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";
import { connect } from "./tv-capture";

async function capture(page: Page, name: string) {
  if (process.env.LANGUAGE_CAPTURES)
    await page.screenshot({ path: `${process.env.LANGUAGE_CAPTURES}/${name}.png` });
}
/** Leaves the lobby for Settings, changes the language and comes back to the same room. */
async function choose(page: Page, language: string) {
  await button(page, "Back").click();
  await page.getByTestId("open-settings").click();
  await page.getByTestId("settings-language").click();
  await page.getByTestId(`language-${language}`).click();
  await expect(page.locator("html")).toHaveAttribute("lang", language);
  await page.getByTestId("settings-back").click();
  await page.getByTestId("settings-back").click();
  await page.locator(".home-actions button[aria-haspopup]").click();
  await page.locator(".your-open").click();
  await expect(page.locator(".room-title")).toBeVisible();
}

test("one room, three phones and a TV each keep their own language", async ({ page, browser }) => {
  const spanish = await browser.newPage();
  const portuguese = await browser.newPage();
  const tv = await browser.newPage({ locale: "es-AR" });
  const link = await create(page);
  await enter(page, spanish, link);
  await enter(page, portuguese, link);
  await choose(spanish, "es");
  await choose(portuguese, "pt-BR");
  await connect(tv, page);
  await expect(tv.locator("html")).toHaveAttribute("lang", "es");
  // Nobody chose a name, so each screen uses its own word for the seat.
  await expect(tv.locator(".tv-row b")).toHaveText(["Sol", "Estrella", "Luna"]);
  await expect(spanish.locator(".room-title")).toHaveText("Tú y Sol, Luna");
  await expect(portuguese.locator(".room-title")).toHaveText("Você e Sol, Estrela");
  await tile(page, "sketch-guess").click();
  for (const p of [page, spanish, portuguese])
    await p.locator(".duo-button--primary").last().click();

  await expect(page.locator(".sk-pick button")).toHaveCount(3, { timeout: 15000 });
  await expect(page.locator(".sketch")).toContainText("Choose a word");
  await expect(spanish.locator(".sketch")).toContainText("Eligiendo una palabra…");
  await expect(portuguese.locator(".sketch")).toContainText("Escolhendo uma palavra…");
  await expect(tv.locator(".tv-sketch")).toContainText("elige una palabra…");
  await page.locator(".sk-pick button").first().click();

  // The room answers with a code, so each phone says it in its own words.
  for (const [p, label, reply] of [
    [spanish, "Tu respuesta", "Prueba otra vez"],
    [portuguese, "Seu palpite", "Tente de novo"],
  ] as const) {
    await p.getByLabel(label).fill("zzzzzzz");
    await p.locator(".sk-toolbox form button").click();
    await expect(p.locator(".sk-toolbox")).toContainText(reply);
  }
  await capture(spanish, "sketch-es");
  await capture(portuguese, "sketch-pt");
  await capture(tv, "sketch-tv-es");
  await Promise.all([spanish, portuguese, tv].map((p) => p.close()));
});
