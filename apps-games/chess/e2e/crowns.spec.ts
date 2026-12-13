import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { pauseClock, startClock, timeControl, WHITE } from "@web-games/chess-core";

const SHOTS = join(
  import.meta.dirname,
  "../../../.agents/resources/2026-12-13/chess-play-modes/M6",
);
mkdirSync(SHOTS, { recursive: true });

/** White to move and mate in one: Ra8#. */
const MATE_IN_ONE = "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1";
const GOLD_TWO = { tier: "gold", gold: 2 };

interface Seed {
  readonly game?: Record<string, unknown>;
  readonly crowns?: Record<string, unknown>;
  readonly evalBar?: boolean;
}

const savedGame = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  mode: "ai",
  opponent: "pip",
  playerColor: 0,
  initialFen: MATE_IN_ONE,
  moves: [],
  hintsUsed: 0,
  takebacks: 0,
  seed: 5,
  startedOn: "2026-12-13",
  clock: null,
  faceToFace: false,
  ...extra,
});

/** A browser profile whose save already holds a vs-Pip game one move from checkmate. */
const openWith = async (browser: Browser, seed: Seed): Promise<Page> => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const data = {
    onboardingDone: true,
    settings: { appDesign: "classic", showEvalBar: seed.evalBar === true },
    game: seed.game ?? null,
    crowns: seed.crowns ?? {},
  };
  await context.addInitScript((payload) => {
    if (localStorage.getItem("chess.save") === null) {
      localStorage.setItem("chess.save", JSON.stringify({ v: 3, data: payload }));
    }
  }, data);
  const page = await context.newPage();
  await page.goto("/?qa=onboarded:1");
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  return page;
};

const winWithRook = async (page: Page): Promise<void> => {
  await page.getByRole("button", { name: "Continue game" }).click();
  await expect(page.locator('[data-screen="game"]')).toBeVisible();
  const resume = page.locator("[data-board-hidden] button");
  if (await resume.isVisible()) await resume.click();
  await page.locator('[data-square="a1"]').click();
  await page.locator('[data-square="a8"]').click();
  await expect(page.locator('[data-result-reason="checkmate"]')).toBeVisible();
};

const shot = async (page: Page, name: string): Promise<void> => {
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(SHOTS, `${name}.png`) });
};

const crowns = (page: Page) => page.locator("[data-result-crowns]");

test("a clean untimed win earns three gold crowns, a reason and New best", async ({ browser }) => {
  const page = await openWith(browser, { game: savedGame() });
  await winWithRook(page);
  await expect(crowns(page)).toHaveAttribute("data-result-crowns", "gold");
  await expect(page.locator('[data-crown="gold"][data-filled="true"]')).toHaveCount(3);
  await expect(page.locator("[data-crowns-label]")).toHaveText("3 of 3 gold crowns");
  await expect(page.locator("[data-crowns-reason]")).toHaveText(
    "Untimed: play with a clock for Platinum",
  );
  await expect(page.locator("[data-new-best]")).toHaveText("New best!");
  await shot(page, "result-gold-three");
  await page.getByRole("button", { name: "New game" }).click();
  await expect(page.locator('[data-screen="setup"]')).toBeVisible();
  const badge = page.locator('[data-persona-crown="pip"]');
  await expect(badge.locator('[data-crown="gold"][data-filled="true"]')).toHaveCount(3);
  await expect(page.locator('[data-persona="odette"] [data-persona-crown]')).toHaveCount(0);
  await shot(page, "picker-pip-three-gold");
  await page.context().close();
});

test("a hint costs a crown and a timed clean win earns Platinum", async ({ browser }) => {
  const hinted = await openWith(browser, { game: savedGame({ hintsUsed: 1 }) });
  await winWithRook(hinted);
  await expect(goldFilled(hinted, "gold")).toHaveCount(2);
  await expect(hinted.locator("[data-crowns-reason]")).toHaveText("1 hint used");
  await shot(hinted, "result-gold-two-one-hint");
  await hinted.context().close();

  const clock = pauseClock(startClock(timeControl(10, 0), WHITE, 0), 1000);
  const timed = await openWith(browser, { game: savedGame({ clock }) });
  await winWithRook(timed);
  await expect(crowns(timed)).toHaveAttribute("data-result-crowns", "platinum");
  await expect(timed.locator('[data-crown="platinum"]')).toHaveCount(1);
  await expect(timed.locator("[data-crowns-label]")).toHaveText("Platinum crown");
  await shot(timed, "result-platinum");
  await timed.context().close();
});

const goldFilled = (page: Page, tier: string) =>
  page.locator(`[data-crown="${tier}"][data-filled="true"]`);

test("a win with the evaluation bar on is casual and earns no crowns", async ({ browser }) => {
  const page = await openWith(browser, {
    game: savedGame(),
    evalBar: true,
    crowns: { pip: GOLD_TWO },
  });
  await winWithRook(page);
  await expect(crowns(page)).toHaveAttribute("data-result-crowns", "none");
  await expect(page.locator("[data-crowns-reason]")).toHaveText("Played with the evaluation bar");
  await expect(page.locator("[data-result-casual]")).toBeVisible();
  await expect(page.locator("[data-new-best]")).toHaveCount(0);
  await shot(page, "result-assisted");
  await page.getByRole("button", { name: "New game" }).click();
  await expect(page.locator('[data-persona-crown="pip"] [data-filled="true"]')).toHaveCount(2);
  await shot(page, "picker-best-kept");
  await page.context().close();
});

test("the picker shows the best crown of each bot", async ({ browser }) => {
  const page = await openWith(browser, {
    crowns: {
      pip: { tier: "platinum", gold: 0 },
      odette: GOLD_TWO,
      ravi: { tier: "gold", gold: 0 },
    },
  });
  await page.getByRole("button", { name: "Play the computer" }).click();
  await expect(page.locator('[data-screen="setup"]')).toBeVisible();
  await expect(page.locator('[data-persona-crown="pip"] [data-crown="platinum"]')).toHaveCount(1);
  await expect(page.locator('[data-persona-crown="odette"] [data-filled="true"]')).toHaveCount(2);
  await expect(page.locator('[data-persona-crown="ravi"] [data-filled="false"]')).toHaveCount(3);
  await expect(page.locator('[data-persona-crown="ingrid"]')).toHaveCount(0);
  await shot(page, "picker-mixed");
  await page.context().close();
});
