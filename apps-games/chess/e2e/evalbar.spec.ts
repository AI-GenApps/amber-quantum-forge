import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Browser, expect, type Page, test } from "@playwright/test";

const SHOTS = join(
  import.meta.dirname,
  "../../../.agents/resources/2026-12-13/chess-play-modes/M5",
);
mkdirSync(SHOTS, { recursive: true });

const PHONE = { width: 390, height: 844 } as const;
const DESKTOP = { width: 1280, height: 800 } as const;
// 1.e4 d5 ... a position where White's queen can walk into a bishop capture (Qg4??).
const BLUNDER_FEN = "rnbqkbnr/ppp2ppp/3p4/4p3/4P3/8/PPPP1PPP/RNBQKBNR_w_KQkq_-_0_3";
const NUMERIC_LABEL = /^(-?M\d+|[+-]\d+\.\d|0\.0)$/;

const open = async (
  browser: Browser,
  viewport: { width: number; height: number },
  qa = "reset:1,onboarded:1,design:classic",
  initScript?: string,
): Promise<Page> => {
  const context = await browser.newContext({
    viewport,
    isMobile: viewport.width < 600,
    hasTouch: true,
  });
  if (initScript !== undefined) await context.addInitScript(initScript);
  const page = await context.newPage();
  if (process.env.EVAL_PROD) {
    // A production build ignores ?qa=: walk through the first-run screens instead.
    await page.goto("/");
    await page.getByRole("radio", { name: "Classic" }).click();
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page.getByRole("button", { name: "Skip", exact: true }).click();
  } else {
    await page.goto(`/?qa=${qa}`);
  }
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  return page;
};

/** Settings > Board & pieces > Show evaluation bar. */
const enableBar = async (page: Page): Promise<void> => {
  await page.locator('.ch-app-nav [data-route="settings"]').click();
  await page.locator('[data-settings-row="board"]').click();
  const toggle = page.getByRole("switch", { name: "Show evaluation bar" });
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await page.locator('.ch-app-nav [data-route="home"]').click();
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
};

const startComputerGame = async (page: Page): Promise<void> => {
  await page.getByRole("button", { name: "Play the computer" }).click();
  await expect(page.locator('[data-screen="setup"]')).toBeVisible();
  const none = page.locator('[data-time="none"]');
  if (await none.count()) await none.click();
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(page.locator('[data-screen="game"]')).toBeVisible();
};

const move = async (page: Page, from: string, to: string): Promise<void> => {
  await page.locator(`[data-square="${from}"]`).click();
  await page.locator(`[data-square="${to}"]`).click();
};

const meter = (page: Page) => page.locator('[role="meter"]');
const percent = async (page: Page): Promise<number> =>
  Number(await meter(page).getAttribute("aria-valuenow"));

const settle = async (page: Page): Promise<void> => {
  await page.evaluate(async () => {
    await document.fonts.ready;
    return true;
  });
  await page.waitForTimeout(600);
};

const boardBox = async (page: Page) => {
  const box = await page.locator(".ch-board-frame").boundingBox();
  if (box === null) throw new Error("board has no box");
  return box;
};

test("the bar is off by default and the Settings toggle turns it on", async ({ browser }) => {
  const page = await open(browser, PHONE);
  await startComputerGame(page);
  await expect(meter(page)).toHaveCount(0);
  const plain = await boardBox(page);
  await page.getByRole("button", { name: "Back" }).click();
  // Back from the game lands on the New game setup screen, where the app nav is hidden.
  await expect(page.locator('[data-screen="setup"]')).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  await enableBar(page);
  await startComputerGame(page);
  await expect(meter(page)).toBeVisible();
  const withBar = await boardBox(page);
  // 13 px bar plus a 5 px gap: the board stays within 20 px of its normal size on a phone.
  expect(plain.width - withBar.width).toBeLessThanOrEqual(20);
  await page.context().close();
});

test("real engine: 1.e4 vs the computer produces a numeric score and a depth", async ({
  browser,
}) => {
  const page = await open(browser, PHONE);
  await enableBar(page);
  // Page-side timestamps: when the bar first mounts (the worker starts) and when depth 15 shows.
  await page.evaluate(() => {
    const marks: Record<string, number> = {};
    (window as unknown as { __evalMarks: Record<string, number> }).__evalMarks = marks;
    new MutationObserver(() => {
      if (marks.mounted === undefined && document.querySelector("[data-eval-bar]")) {
        marks.mounted = performance.now();
      }
      const depth = document.querySelector("[data-eval-depth]")?.getAttribute("data-eval-depth");
      if (marks.depth15 === undefined && depth === "15") marks.depth15 = performance.now();
    }).observe(document.body, { subtree: true, childList: true, attributes: true });
  });
  await startComputerGame(page);
  await expect(meter(page)).toBeVisible();
  await expect(page.locator("[data-eval-depth]")).toHaveText("d15", { timeout: 60_000 });
  const marks = await page.evaluate(
    () => (window as unknown as { __evalMarks: Record<string, number> }).__evalMarks,
  );
  const toDepth15 = Math.round((marks.depth15 ?? 0) - (marks.mounted ?? 0));
  console.log(`time to depth 15 from the start position in Chromium: ${toDepth15} ms`);
  writeFileSync(
    join(SHOTS, process.env.EVAL_PROD ? "time-to-depth-15-build.txt" : "time-to-depth-15-dev.txt"),
    `Start position, go depth 15, from the bar mounting to the d15 label (Chromium, ${process.env.EVAL_TARGET ?? "vite dev server"}): ${toDepth15} ms\n`,
  );
  expect(toDepth15).toBeLessThan(30_000);
  await expect(page.locator("[data-eval-score]")).toHaveText(NUMERIC_LABEL);
  const label = await page.locator("[data-eval-score]").innerText();
  const value = Number(await meter(page).getAttribute("aria-valuenow"));
  expect(value).toBeGreaterThan(40);
  expect(value).toBeLessThan(65);
  expect(await meter(page).getAttribute("aria-valuetext")).toMatch(/^(White|Black) |^Even/);
  console.log(`start position: ${label}, meter ${value}`);
  await settle(page);
  await page.screenshot({ path: join(SHOTS, "phone-start.png") });

  await move(page, "e2", "e4");
  await expect(page.locator(".ch-moves--offline [data-ply='0']")).toHaveText("e4");
  await expect(page.locator("[data-eval-score]")).toHaveText(NUMERIC_LABEL, { timeout: 60_000 });
  await expect(page.locator("[data-eval-depth]")).toHaveText("d15", { timeout: 60_000 });
  await settle(page);
  await page.screenshot({ path: join(SHOTS, "phone-after-e4.png") });
  await page.context().close();
});

test("a blunder from a prepared position swings the bar", async ({ browser }) => {
  const page = await open(browser, PHONE, `reset:1,onboarded:1,design:classic,fen:${BLUNDER_FEN}`);
  await enableBar(page);
  await page.getByRole("button", { name: "Continue game" }).click();
  await expect(page.locator('[data-screen="game"]')).toBeVisible();
  await expect(page.locator("[data-eval-depth]")).toHaveText("d15", { timeout: 60_000 });
  const before = await percent(page);
  expect(before).toBeGreaterThan(40);
  const beforeLabel = await page.locator("[data-eval-score]").innerText();

  await move(page, "d1", "g4");
  await expect(page.locator(".ch-moves--offline [data-ply='0']")).toHaveText("Qg4");
  // Black to move wins the queen: the bar must drop to Black's side once the new search reports.
  await expect.poll(async () => await percent(page), { timeout: 60_000 }).toBeLessThan(25);
  await expect(page.locator("[data-eval-depth]")).toHaveText("d15", { timeout: 60_000 });
  const afterLabel = await page.locator("[data-eval-score]").innerText();
  console.log(`blunder: ${beforeLabel} (${before}) -> ${afterLabel} (${await percent(page)})`);
  expect(afterLabel.startsWith("-")).toBe(true);
  // Pass and Play turns the board to the player to move (Black): the bar flips with it.
  await expect(meter(page)).toHaveAttribute("data-flipped", "true");
  await expect(meter(page)).toHaveAttribute("data-lead", "black");
  await settle(page);
  await page.screenshot({ path: join(SHOTS, "phone-blunder-flipped.png") });
  await page.context().close();
});

test("two-column desktop layout keeps the bar beside the board", async ({ browser }) => {
  // Reference: the board width in the same layout with the bar off.
  const plain = await open(browser, DESKTOP);
  await startComputerGame(plain);
  const plainBoard = await boardBox(plain);
  await plain.context().close();
  const page = await open(browser, DESKTOP);
  await enableBar(page);
  await startComputerGame(page);
  await expect(page.locator("[data-eval-depth]")).toHaveText("d15", { timeout: 60_000 });
  const bar = await meter(page).boundingBox();
  const board = await boardBox(page);
  expect(bar).not.toBeNull();
  if (bar === null) return;
  expect(bar.width).toBeGreaterThanOrEqual(10);
  expect(bar.width).toBeLessThanOrEqual(14);
  // Beside the board, the same height, no overlap.
  expect(bar.x + bar.width).toBeLessThanOrEqual(board.x + 1);
  expect(Math.abs(bar.height - board.height)).toBeLessThanOrEqual(2);
  expect(Math.abs(bar.y - board.y)).toBeLessThanOrEqual(2);
  // The bar costs only its own width plus the gap: the board still fills its column.
  expect(Math.abs(board.width - plainBoard.width)).toBeLessThanOrEqual(20);
  expect(Math.abs(board.height - plainBoard.height)).toBeLessThanOrEqual(20);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await settle(page);
  await page.screenshot({ path: join(SHOTS, "desktop-start.png") });
  await page.context().close();
});

test("reduced motion removes the height transition", async ({ browser }) => {
  const context = await browser.newContext({ viewport: PHONE, reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/?qa=reset:1,onboarded:1,design:classic");
  await enableBar(page);
  await startComputerGame(page);
  const duration = await page
    .locator(".ch-eval-white")
    .evaluate((element) => getComputedStyle(element).transitionDuration);
  expect(Number.parseFloat(duration)).toBeLessThan(0.01);
  await context.close();
});

test("a worker that cannot load shows a quiet label and the game keeps going", async ({
  browser,
}) => {
  // A Worker whose script never loads: the error event fires and nothing ever answers.
  const page = await open(
    browser,
    PHONE,
    "reset:1,onboarded:1,design:classic",
    `window.Worker = function BrokenWorker() {
      this.onerror = null;
      this.postMessage = function () {};
      this.terminate = function () {};
      setTimeout(() => this.onerror && this.onerror(new Event("error")), 50);
    };`,
  );
  await enableBar(page);
  await startComputerGame(page);
  await expect(meter(page)).toHaveAttribute("data-kind", "unavailable", { timeout: 20_000 });
  await expect(meter(page)).toHaveAttribute("aria-valuetext", "Engine unavailable");
  await move(page, "e2", "e4");
  await expect(page.locator(".ch-moves--offline [data-ply='0']")).toHaveText("e4");
  await settle(page);
  await page.screenshot({ path: join(SHOTS, "phone-engine-unavailable.png") });
  await page.context().close();
});
