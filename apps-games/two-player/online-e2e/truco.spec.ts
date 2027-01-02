import { expect, test } from "@playwright/test";
import { create, enter, tile } from "./group-helpers";
import { expectPrivate, localAssets, playMatch, trucoViews } from "./truco-helpers";

test.skip(process.env.DUO_PARTY_TEST !== "1", "Requires multi-phone rooms");

// These rooms keep no choice of rules, so they play the Argentine set. saved-truco.spec.ts has both.
test("two phones play Argentine Truco to a result and never see each other's cards", async ({
  page: host,
  browser,
}) => {
  test.setTimeout(420000);
  const guest = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await localAssets(host, guest);
  const seen = [trucoViews(host), trucoViews(guest)];
  await enter(host, guest, await create(host));
  await tile(host, "truco").click();
  await playMatch(host, guest, { ready: "Ready", shot: "online" });
  expect(seen[0]!.every((view) => view.rules === "ar" && view.target === 15)).toBe(true);
  expectPrivate(seen);
  await guest.close();
});

test.describe("on a Spanish phone", () => {
  test.use({ locale: "es-ES", viewport: { width: 390, height: 844 } });
  test("one phone plays Truco in Spanish without widening the page", async ({ page }) => {
    await localAssets(page);
    await page.goto("/games/truco/play/bot");
    await expect(page.getByTestId("tr-p1")).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId("match")).toHaveAttribute("data-phase", "playing", {
      timeout: 12000,
    });
    const mine = page.locator('[data-testid="tr-p1"][data-enabled="true"]');
    await expect(mine.or(page.getByTestId("tr-next")).first()).toBeVisible({ timeout: 20000 });
    await expect(page.getByTestId("tr-value")).toContainText("Esta mano");
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
      .toBeLessThanOrEqual(0);
  });
});
