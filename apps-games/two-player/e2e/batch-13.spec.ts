import { expect, type Page, test } from "@playwright/test";
import {
  openAndStart,
  openGame,
  type StartOptions,
  shot,
  startGame,
  waitForPlaying,
  watchConsole,
} from "./helpers/index";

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

/** One turn of Tint Twist: a colour, the selected card, Next, the first card that fits, or a draw. */
async function twist(page: Page) {
  const first = page
    .getByTestId("tt-color-0")
    .or(page.getByTestId("tt-play"))
    .or(page.getByTestId("tt-next"));
  if (await first.first().isVisible()) return first.first().click();
  const card = page.locator('.tt-card[data-dim="false"]').first();
  if (await card.isVisible()) return card.click();
  await page.getByTestId("tt-draw").or(page.getByTestId("tt-pass")).click();
}

/** One turn of Truco: hand over, answer, or throw the first card. */
async function truco(page: Page) {
  const button = page.getByTestId("tr-next").or(page.getByTestId("tr-accept"));
  if (await button.first().isVisible()) return button.first().click();
  const card = page.locator(".tr-card").first();
  await card.click();
  await page.getByTestId("tr-play").click();
}

/** One turn of Rummy: next deal, close when possible, discard the first free card, or draw. */
async function rummy(page: Page) {
  const next = page.getByTestId("rm-next");
  if (await next.isVisible()) return next.click();
  const close = page.getByTestId("rm-close");
  if (!(await close.isVisible())) return page.getByTestId("rm-stock").click();
  // A ring marks the cards that would close; the buttons may still be in their short pause.
  if (await page.locator(".rm-card[data-closes]").count()) {
    await close.click();
    // The app's choice of card is asked once more.
    if (await close.isVisible()) await close.click();
    return;
  }
  await page.locator('.rm-card[aria-disabled="false"]').first().click();
  await page.getByTestId("rm-drop").click();
}

const GAMES = {
  dominoes: { prefix: "dom", turn: domino },
  "tint-twist": { prefix: "tt", turn: twist },
  truco: { prefix: "tr", turn: truco },
  rummy: { prefix: "rm", turn: rummy },
};

/** Takes every turn until the match ends. Between friends each cover must hide the hand. */
async function playOut(page: Page, slug: keyof typeof GAMES) {
  const { prefix, turn } = GAMES[slug];
  const over = page.locator("[data-testid='match'][data-phase='match-end']");
  const ready = page.getByTestId("pass-device-ready");
  const mine = page
    .locator(`[data-testid^="${prefix}-p"][data-enabled="true"]`)
    .or(page.locator(`[data-testid="${prefix}-next"]:enabled`));
  let covers = 0;
  for (let i = 0; i < 600; i++) {
    await expect(over.or(ready).or(mine.first())).toBeVisible({ timeout: 20_000 });
    if (await over.isVisible()) return covers;
    if (await ready.isVisible()) {
      await expect(page.locator(`.${prefix}-hand, .${prefix}-summary`)).toHaveCount(0);
      if (!covers++) await shot(page, `${slug}-cover.png`);
      await ready.click();
    } else {
      await turn(page);
      await fits(page);
    }
  }
  throw new Error("no result");
}

/** Truco is played once with each rule set, chosen on the card before the match. */
async function open(page: Page, slug: keyof typeof GAMES, rules: string, options?: StartOptions) {
  if (!rules) return openAndStart(page, slug, options);
  await openGame(page, slug);
  await page.getByTestId(`rules-${rules}`).click();
  await startGame(page, options);
}

test("a double tap on Cancel presses nothing that lay under it", async ({ page }) => {
  await openAndStart(page, "truco");
  await waitForPlaying(page);
  const ready = page.getByTestId("pass-device-ready");
  const twice = async () => {
    const box = await page.getByTestId("tr-cancel").boundingBox();
    if (!box) throw new Error("no Cancel");
    // Near the left end, where Leave hand and Refuse sit.
    const at = [box.x + 40, box.y + box.height / 2] as const;
    await page.touchscreen.tap(...at);
    await page.waitForTimeout(120);
    await page.touchscreen.tap(...at);
    await expect(page.getByTestId("tr-calls")).toHaveCount(0);
  };
  await ready.click();
  const call = page.getByTestId("tr-call");
  await expect(call).toBeEnabled();
  await call.click();
  await twice();
  await expect(call).toBeEnabled();
  await expect(page.getByTestId("tr-leave")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".tr-card")).toHaveCount(3);
  await call.click();
  await page.getByTestId("tr-say-truco").click();
  await ready.click();
  const raise = page.getByTestId("tr-raise");
  await expect(raise).toBeEnabled();
  await raise.click();
  await twice();
  await expect(raise).toBeEnabled();
  await expect(page.getByTestId("tr-refuse")).toBeVisible();
});

for (const [slug, rules] of [
  ["dominoes", ""],
  ["tint-twist", ""],
  ["truco", "ar"],
  ["truco", "br"],
  ["rummy", ""],
] as const) {
  const name = rules ? `${slug} (${rules})` : slug;
  test(`${name} between friends reaches a result and hides each hand until it changes hands`, async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const errors = watchConsole(page);
    await open(page, slug, rules);
    await waitForPlaying(page);
    expect(await playOut(page, slug)).toBeGreaterThan(3);
    await shot(page, `${slug}${rules}-friend.png`);
    errors.assertClean();
  });

  test(`${name} against the bot reaches a result`, async ({ page }) => {
    test.setTimeout(240_000);
    const errors = watchConsole(page);
    await open(page, slug, rules, { mode: "bot", level: 3 });
    await waitForPlaying(page);
    expect(await playOut(page, slug)).toBe(0);
    await shot(page, `${slug}${rules}-bot.png`);
    errors.assertClean();
  });
}

/** The two friends build a line on rows 8 and 6; against the bot, Red takes the first free point. */
async function stones(page: Page, mode: "friend" | "bot") {
  const table = page.getByTestId("gomoku-table");
  const over = page.locator("[data-testid='match'][data-phase='match-end']");
  for (let i = 0; i < 225; i++) {
    // Only the player to move has live arrows; against the bot that is always Red.
    const ready = page.locator('[data-testid^="gomoku-left-"]:enabled');
    await expect(over.or(ready)).toBeVisible({ timeout: 20_000 });
    if (await over.isVisible()) return;
    const seat = (await table.getAttribute("data-turn")) as "p1" | "p2";
    const moved = Number(await table.getAttribute("data-moves"));
    const free = page.locator('[data-testid^="gomoku-tap-"][aria-label$="empty"]');
    const point =
      mode === "bot"
        ? free.first()
        : page.getByTestId(`gomoku-tap-${3 + (i >> 1)}-${i % 2 ? 6 : 8}`);
    await point.click();
    await page.getByTestId(`gomoku-place-${seat}`).click();
    await expect
      .poll(async () => Number(await table.getAttribute("data-moves")))
      .toBeGreaterThan(moved);
    await fits(page);
  }
  throw new Error("no result");
}

for (const mode of ["friend", "bot"] as const) {
  test(`gomoku ${mode === "bot" ? "against the bot" : "between friends"} reaches a result on one shared board`, async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const errors = watchConsole(page);
    await openAndStart(page, "gomoku", mode === "bot" ? { mode, level: 3 } : {});
    await waitForPlaying(page);
    await stones(page, mode);
    await expect(page.getByTestId("gomoku-win")).toHaveCount(1);
    await expect(page.getByTestId("pass-device-ready")).toHaveCount(0);
    await shot(page, `gomoku-${mode}.png`);
    errors.assertClean();
  });
}
