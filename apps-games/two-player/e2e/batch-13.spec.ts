import { expect, type Page, test } from "@playwright/test";
import { openAndStart, shot, waitForPlaying, watchConsole } from "./helpers/index";

/**
 * Batch 13 smoke on the narrowest common phone: the hidden-hand games start vs Friend behind the
 * pass cover and vs Bot, take real taps, and never widen the page.
 */
test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

const fits = (page: Page) =>
  expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
    .toBeLessThanOrEqual(0);

/** One turn for the player who may look, playing the first tile that fits. */
async function domino(page: Page) {
  const next = page.getByTestId("dom-next");
  if (await next.isVisible()) return next.click();
  const stuck = page.getByTestId("dom-draw").or(page.getByTestId("dom-pass"));
  if (await stuck.isVisible()) return stuck.click();
  await page.locator('.dom-tile[data-dim="false"]').first().click();
  const left = page.getByTestId("dom-left");
  // With two ends to choose from, the lit end on the table is tapped, turned screen or not.
  if (await left.isVisible()) return page.locator('.dom-end--aim[data-end="left"]').click();
  await page.getByTestId("dom-play").click();
}

/** Takes every turn until the match ends. Between friends each cover must hide the hand. */
async function playOut(page: Page) {
  const over = page.locator("[data-testid='match'][data-phase='match-end']");
  const ready = page.getByTestId("pass-device-ready");
  const mine = page
    .locator('[data-testid^="dom-p"][data-enabled="true"]')
    .or(page.locator('[data-testid="dom-next"]:enabled'));
  let covers = 0;
  for (let i = 0; i < 600; i++) {
    await expect(over.or(ready).or(mine.first())).toBeVisible({ timeout: 20_000 });
    if (await over.isVisible()) return covers;
    if (await ready.isVisible()) {
      await expect(page.locator(".dom-hand, .dom-summary")).toHaveCount(0);
      if (!covers++) await shot(page, "dominoes-cover.png");
      await ready.click();
    } else {
      await domino(page);
      await fits(page);
    }
  }
  throw new Error("no result");
}

test("dominoes between friends reaches a result and hides each hand until it changes hands", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const errors = watchConsole(page);
  await openAndStart(page, "dominoes");
  await waitForPlaying(page);
  expect(await playOut(page)).toBeGreaterThan(3);
  await shot(page, "dominoes-friend.png");
  errors.assertClean();
});

test("dominoes against the bot reaches a result", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = watchConsole(page);
  await openAndStart(page, "dominoes", { mode: "bot", level: 3 });
  await waitForPlaying(page);
  expect(await playOut(page)).toBe(0);
  await shot(page, "dominoes-bot.png");
  errors.assertClean();
});
