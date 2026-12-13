import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { generatePosition, parsePlacement, squareName } from "@web-games/chess-core";

const SHOTS = join(
  import.meta.dirname,
  "../../../.agents/resources/2026-12-13/chess-play-modes/M7",
);
mkdirSync(SHOTS, { recursive: true });

const MOBILE = { width: 390, height: 844 } as const;
const SEED = 7;
/** Palette ids use the piece type number; the board marks pieces by letter. */
const TYPE_OF = "_pnbrqk";

const shot = (page: Page, name: string) => page.screenshot({ path: join(SHOTS, `${name}.png`) });

const open = async (browser: import("@playwright/test").Browser, design: string) => {
  const context = await browser.newContext({ viewport: MOBILE, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.goto(`/?qa=reset:1,onboarded:1,design:${design}&tseed=${SEED}`);
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  return { page, context };
};

interface Seen {
  readonly square: string;
  readonly code: string;
}

const readTarget = (page: Page): Promise<Seen[]> =>
  page.locator("[data-train-piece]").evaluateAll((nodes) =>
    nodes.map((node) => ({
      square: node.getAttribute("data-train-piece") ?? "",
      code: node.querySelector("[data-piece]")?.getAttribute("data-piece") ?? "",
    })),
  );

const paletteId = (code: string): string => `${code[0]}${TYPE_OF.indexOf(code[1] ?? "")}`;

const placeCode = async (page: Page, id: string, square: string): Promise<void> => {
  await page.locator(`[data-palette-piece="${id}"]`).click();
  await page.locator(`.ch-train-board [data-square="${square}"]`).click();
};

test("Home entry and hub work in both designs on a phone", async ({ browser }) => {
  for (const design of ["classic", "studio"]) {
    const { page, context } = await open(browser, design);
    const card = page.locator("[data-training-card]");
    await card.scrollIntoViewIfNeeded();
    await expect(card).toBeVisible();
    await shot(page, `home-${design}`);
    await card.click();
    await expect(page.locator('[data-screen="training"]')).toBeVisible();
    await expect(page.locator("[data-tier]")).toHaveCount(5);
    await expect(page.locator(".ch-app-nav")).toBeVisible();
    await expect(page.locator('[data-slot="daily-leaderboard"]')).toBeVisible();
    await shot(page, `hub-${design}`);
    await page.locator(".ch-outlet").evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await shot(page, `hub-${design}-tiers`);
    await context.close();
  }
});

test("a Classic Easy round runs end to end with a fixed seed", async ({ browser }) => {
  const { page, context } = await open(browser, "classic");
  await page.locator("[data-training-card]").click();
  await page.locator('[data-tier="easy"]').click();

  // Memorize: target visible, countdown running, tab bar hidden.
  await expect(page.locator('[data-run-phase="memorize"]')).toBeVisible();
  await expect(page.locator(".ch-app-nav")).toHaveCount(0);
  const target = await readTarget(page);
  // The QA seed deals the same position every run.
  const expected = parsePlacement(generatePosition("easy", SEED).fen) ?? [];
  expect(target.map((entry) => entry.square).sort()).toEqual(
    expected.flatMap((piece, square) => (piece === 0 ? [] : [squareName(square)])).sort(),
  );
  await expect(page.locator(".ch-train-timer-value")).toHaveText(/^1[0-5]s$/);
  await shot(page, "memorize");

  await page.getByRole("button", { name: "I am ready" }).click();
  await expect(page.locator('[data-run-phase="reconstruct"]')).toBeVisible();
  await expect(page.locator("[data-train-piece]")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Submit/ })).toBeDisabled();
  await shot(page, "reconstruct-empty");

  // Rebuild: one right, one wrong colour, one extra, and the rest left out (missing).
  const [right, wrong] = target;
  if (!right || !wrong) throw new Error("target needs pieces");
  await placeCode(page, paletteId(right.code), right.square);
  const flipped = `${wrong.code[0] === "w" ? "b" : "w"}${wrong.code[1]}`;
  await placeCode(page, paletteId(flipped), wrong.square);
  const used = new Set(target.map((entry) => entry.square));
  const extra = ["a5", "h5", "d5", "e5"].find((square) => !used.has(square)) ?? "a5";
  await placeCode(page, "w1", extra);
  await expect(page.getByRole("button", { name: /^Submit/ })).toBeEnabled();
  await shot(page, "reconstruct-partial");

  // The eraser removes the extra pawn and Clear board empties the lot; then rebuild again.
  await page.locator("[data-palette-eraser]").click();
  await page.locator(`.ch-train-board [data-square="${extra}"]`).click();
  await expect(page.locator("[data-train-piece]")).toHaveCount(2);
  await placeCode(page, "w1", extra);
  await page.getByRole("button", { name: "Clear board" }).click();
  await expect(page.locator("[data-train-piece]")).toHaveCount(0);
  await placeCode(page, paletteId(right.code), right.square);
  await placeCode(page, paletteId(flipped), wrong.square);
  await placeCode(page, "w1", extra);
  await page.getByRole("button", { name: /^Submit/ }).click();

  // Analyze.
  await expect(page.locator('[data-run-phase="analyze"]')).toBeVisible();
  await expect(page.locator(`[data-square="${right.square}"]`)).toHaveAttribute(
    "data-status",
    "correct",
  );
  await expect(page.locator(`[data-square="${wrong.square}"]`)).toHaveAttribute(
    "data-status",
    "wrong-piece",
  );
  await expect(page.locator(`[data-square="${extra}"]`)).toHaveAttribute("data-status", "extra");
  expect(await page.locator('[data-status="missing"]').count()).toBe(target.length - 2);
  const accuracy = await page.locator("[data-accuracy-value]").textContent();
  expect(accuracy).toMatch(/^\d{1,3}%$/);
  expect(accuracy).not.toBe("100%");
  await shot(page, "analyze");
  await page.getByRole("button", { name: "Show target" }).click();
  await expect(page.locator('[data-train-board="analyze-target"]')).toBeVisible();
  await expect(page.locator("[data-train-piece]")).toHaveCount(target.length);
  await shot(page, "analyze-target");
  await page.getByRole("button", { name: "Show my board" }).click();

  // Next round starts a new memorize phase; the best is kept on the hub.
  await page.getByRole("button", { name: "Next round" }).click();
  await expect(page.locator('[data-run-phase="memorize"]')).toBeVisible();
  await page.getByRole("button", { name: "I am ready" }).click();
  await page.getByRole("button", { name: "Clear board" }).waitFor();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.locator('[data-screen="training"]')).toBeVisible();
  await expect(page.locator('[data-tier="easy"]')).toContainText(`Best ${accuracy}`);
  await shot(page, "hub-after-round");
  await context.close();
});

test("the countdown clears the board by itself", async ({ browser }) => {
  const { page, context } = await open(browser, "classic");
  await page.locator("[data-training-card]").click();
  await page.locator('[data-tier="easy"]').click();
  await expect(page.locator('[data-run-phase="memorize"]')).toBeVisible();
  await expect(page.locator('[data-run-phase="reconstruct"]')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator("[data-train-piece]")).toHaveCount(0);
  await context.close();
});
