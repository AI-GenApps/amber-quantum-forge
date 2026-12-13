import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { type Browser, expect, type Page, test } from "@playwright/test";

const SHOTS = join(
  import.meta.dirname,
  "../../../.agents/resources/2026-12-13/chess-play-modes/M9",
);
mkdirSync(SHOTS, { recursive: true });

const PHONE = { width: 390, height: 844 } as const;
const QA = "reset:1,onboarded:1,design:classic";
// King on d1 between rooks on b1 and g1, every square between them empty: both castles are legal.
const CASTLE_FEN = "1r1k2r1/pppppppp/8/8/8/8/PPPPPPPP/1R1K2R1_w_GBgb_-_0_1";

const open = async (browser: Browser, qa: string = QA): Promise<Page> => {
  const context = await browser.newContext({ viewport: PHONE, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.goto(`/?qa=${qa}`);
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  return page;
};

const settle = async (page: Page): Promise<void> => {
  await page.evaluate(async () => {
    await document.fonts.ready;
    return true;
  });
  await page.waitForTimeout(500);
};

const shot = async (page: Page, name: string): Promise<void> => {
  await settle(page);
  await page.screenshot({ path: join(SHOTS, `${name}.png`) });
};

const shotOf = async (page: Page, selector: string, name: string): Promise<void> => {
  await page.locator(selector).first().scrollIntoViewIfNeeded();
  await shot(page, name);
};

const openSetup = async (page: Page): Promise<void> => {
  await page.getByRole("button", { name: "Pass and play" }).click();
  await expect(page.locator('[data-screen="setup"]')).toBeVisible();
};

const move = async (page: Page, from: string, to: string): Promise<void> => {
  await page.locator(`[data-board] [data-square="${from}"]`).click();
  await page.locator(`[data-board] [data-square="${to}"]`).click();
};

const clockOf = (page: Page, side: "white" | "black") =>
  page.locator(`[data-panel][data-side="${side}"] [data-clock-slot]`);
const nameOf = (page: Page, side: "white" | "black") =>
  page.locator(`[data-panel][data-side="${side}"] .ch-panel-name`);
const pieceAt = (page: Page, square: string) =>
  page.locator(`[data-piece-square="${square}"] [data-piece]`);

test("names, No Queen for White, and separate clocks 10+2 against 3+5", async ({ browser }) => {
  const page = await open(browser);
  await openSetup(page);
  await expect(page.locator('[data-name-field="white"]')).toHaveValue("Player 1");
  await expect(page.locator('[data-name-field="black"]')).toHaveValue("Player 2");
  await page.locator('[data-name-field="white"]').fill("Asha");
  await page.locator('[data-name-field="black"]').fill("Ben");
  await shot(page, "01-setup-names");

  await page.locator('[data-start-mode="handicap"]').click();
  await page.locator('[data-preset="noQueen"][data-preset-side="white"]').click();
  await expect(page.locator('[data-preset="noQueen"][data-preset-side="white"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator('[data-start-board] [data-square="d1"]')).toHaveAttribute(
    "data-removed",
    "true",
  );
  await shotOf(page, '[data-handicap-panel="true"]', "02-setup-no-queen-preview");

  await page.getByRole("switch", { name: "Edit board" }).click();
  await page.locator('[data-start-board] [data-square="g8"]').click();
  await expect(page.locator('[data-start-board] [data-square="g8"]')).toHaveAttribute(
    "data-removed",
    "true",
  );
  await shotOf(page, '[data-start-board="handicap"]', "03-setup-board-editor");

  await page.locator('[data-time="custom"]').click();
  await page.getByRole("switch", { name: "Separate clocks" }).click();
  const field = async (name: string, value: string): Promise<void> => {
    const input = page.locator(`[data-time-field="${name}"]`);
    await input.fill(value);
    await input.blur();
  };
  await field("minutes", "10");
  await field("increment", "2");
  await field("minutes-black", "3");
  await field("increment-black", "5");
  await shotOf(page, '[data-time-split="true"]', "04-setup-separate-clocks");

  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(page.locator('[data-screen="game"]')).toBeVisible();
  await expect(nameOf(page, "white")).toHaveText("Asha");
  await expect(nameOf(page, "black")).toHaveText("Ben");
  await expect(clockOf(page, "white")).toHaveText(/^10:0[0-9]$|^9:5[0-9]$/);
  await expect(clockOf(page, "black")).toHaveText("3:00");
  await expect(pieceAt(page, "d1")).toHaveCount(0);
  await expect(pieceAt(page, "d8")).toHaveCount(1);
  await expect(pieceAt(page, "g8")).toHaveCount(0);
  await expect(page.locator(".ch-banner-text")).toHaveText("Asha to move");
  await shot(page, "05-game-start");

  await move(page, "e2", "e4");
  await expect(page.locator(".ch-banner-text")).toHaveText("Ben to move");
  // 10:00 minus a moment, plus the 2 second increment.
  await expect(clockOf(page, "white")).toHaveText(/^10:0[0-2]$/);
  await move(page, "e7", "e5");
  await expect(page.locator(".ch-banner-text")).toHaveText("Asha to move");
  // 3:00 minus a moment, plus the 5 second increment.
  await expect(clockOf(page, "black")).toHaveText(/^3:0[3-5]$/);
  await expect(page.locator('[data-panel][data-side="white"]')).toHaveAttribute(
    "data-active",
    "true",
  );
  await shot(page, "06-game-after-two-moves");
  await page.context().close();
});

test("a Chess960 game from setup, and castling on the board", async ({ browser }) => {
  const page = await open(browser);
  await openSetup(page);
  await page.locator('[data-start-mode="chess960"]').click();
  const idText = await page.locator("[data-chess960-id]").textContent();
  expect(idText).toMatch(/^Position #\d+$/);
  await page.getByRole("button", { name: "Shuffle", exact: true }).click();
  const shuffled = await page.locator("[data-chess960-id]").textContent();
  expect(shuffled).not.toBe(idText);
  await shotOf(page, '[data-chess960-panel="true"]', "07-setup-chess960");
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(page.locator('[data-screen="game"]')).toBeVisible();
  await expect(page.locator("[data-piece-square]")).toHaveCount(32);
  await expect(nameOf(page, "white")).toHaveText("Player 1");
  await expect(page.locator(".ch-banner-text")).toHaveText("White to move");
  await shot(page, "08-chess960-game");
  await page.context().close();

  const castle = await open(browser, `${QA},fen:${CASTLE_FEN}`);
  await castle.getByRole("button", { name: "Continue game" }).click();
  await expect(castle.locator('[data-screen="game"]')).toBeVisible();
  await castle.locator('[data-board] [data-square="d1"]').click();
  await expect(castle.locator('[data-mark-square="g1"] [data-legal-dot="move"]')).toBeVisible();
  await expect(castle.locator('[data-mark-square="b1"] [data-legal-dot="move"]')).toBeVisible();
  await shot(castle, "09-chess960-castling-targets");
  await castle.locator('[data-board] [data-square="g1"]').click();
  await expect(pieceAt(castle, "g1")).toHaveAttribute("data-piece", "wk");
  await expect(pieceAt(castle, "f1")).toHaveAttribute("data-piece", "wr");
  await expect(pieceAt(castle, "d1")).toHaveCount(0);
  await expect(castle.locator(".ch-moves")).toContainText("O-O");
  await shot(castle, "10-chess960-castled");
  await castle.context().close();
});
