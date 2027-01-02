import { type Browser, expect, type Page, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";
import { capture, expectPrivate, localAssets, playMatch, trucoViews } from "./truco-helpers";

test.skip(process.env.DUO_PARTY_TEST !== "1", "Requires multi-phone rooms");

/** Two phones in one room with Truco picked by the host, whose phone speaks `language`. */
async function room(host: Page, browser: Browser, language: "en" | "pt-BR") {
  const guest = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await localAssets(host, guest);
  const seen = [trucoViews(host), trucoViews(guest)];
  await enter(host, guest, await create(host));
  if (language !== "en") await speak(host, language);
  await tile(host, "truco").click();
  return { guest, seen };
}

/** Leaves the lobby for Settings, changes the language and comes back to the same room. */
async function speak(page: Page, language: string) {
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

const rules = (page: Page) => page.getByTestId("room-truco-rules").first();

test("an English host gets Argentine Truco, and the guest sees it", async ({
  page: host,
  browser,
}) => {
  test.setTimeout(420000);
  const { guest, seen } = await room(host, browser, "en");
  await expect(rules(host)).toHaveValue("ar");
  await expect(rules(guest)).toHaveText("Argentine");
  await capture(host, "online-rules");
  await playMatch(host, guest, { ready: "Ready", shot: "saved-online" });
  expect(seen[0]?.every((view) => view.rules === "ar" && view.target === 15)).toBe(true);
  expectPrivate(seen);
  await guest.close();
});

test("a Portuguese host gets Brazilian Truco, and two phones play it to a result", async ({
  page: host,
  browser,
}) => {
  test.setTimeout(420000);
  const { guest, seen } = await room(host, browser, "pt-BR");
  await expect(rules(host)).toHaveValue("br");
  await expect(rules(guest)).toHaveText("Brazilian");
  await capture(host, "br-online-rules");
  await playMatch(host, guest, { ready: "Pronto", shot: "br-online" });
  for (const views of seen)
    expect(views.every((view) => view.target === 12 && view.vira !== null)).toBe(true);
  expectPrivate(seen);
  await guest.close();
});

test("the guest sees the host change the rules before Ready", async ({ page: host, browser }) => {
  const { guest, seen } = await room(host, browser, "pt-BR");
  await expect(rules(guest)).toHaveText("Brazilian");
  await rules(host).selectOption("ar");
  await expect(rules(guest)).toHaveText("Argentine");
  await button(host, "Pronto").click({ timeout: 15000 });
  await button(guest, "Ready").click({ timeout: 15000 });
  for (const p of [host, guest])
    await expect(p.locator('[data-testid="tr-value"] + span')).toContainText("15");
  expect(seen[1]!.at(-1)?.rules).toBe("ar");
  await guest.close();
});
