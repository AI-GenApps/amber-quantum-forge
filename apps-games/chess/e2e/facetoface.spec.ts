import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { type Browser, expect, type Page, test } from "@playwright/test";

const SHOTS = join(
  import.meta.dirname,
  "../../../.agents/resources/2026-12-13/chess-play-modes/M11",
);
mkdirSync(SHOTS, { recursive: true });

const PHONE = { width: 390, height: 844 } as const;
const TABLET = { width: 1024, height: 1366 } as const;
const DESKTOP = { width: 1280, height: 800 } as const;
const QA = "reset:1,onboarded:1,design:classic";

const open = async (
  browser: Browser,
  viewport: { width: number; height: number },
): Promise<Page> => {
  const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.goto(`/?qa=${QA}`);
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  return page;
};

const settle = async (page: Page): Promise<void> => {
  await page.evaluate(async () => {
    await document.fonts.ready;
    return true;
  });
  await page.waitForTimeout(400);
};

const shot = async (page: Page, name: string): Promise<void> => {
  await settle(page);
  await page.screenshot({ path: join(SHOTS, `${name}.png`) });
};

const flipToggle = (page: Page) => page.getByRole("switch", { name: "Flip board after each turn" });

/** Pass and Play setup, then Start. `flip` false is face to face. */
const startPass = async (page: Page, flip: boolean): Promise<void> => {
  await page.getByRole("button", { name: "Pass and play" }).click();
  await expect(page.locator('[data-screen="setup"]')).toBeVisible();
  await page.locator('[data-time="none"]').click();
  await expect(page.locator("[data-pass-options] [role='switch']")).toHaveCount(1);
  await expect(page.locator("[data-pass-options]")).not.toContainText("Face to face");
  await expect(flipToggle(page)).toHaveAttribute("aria-checked", "true");
  if (!flip) await flipToggle(page).click();
  await expect(flipToggle(page)).toHaveAttribute("aria-checked", flip ? "true" : "false");
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await expect(page.locator('[data-screen="game"]')).toBeVisible();
};

const move = async (page: Page, from: string, to: string): Promise<void> => {
  await page.locator(`[data-board] [data-square="${from}"]`).click();
  await page.locator(`[data-board] [data-square="${to}"]`).click();
};

/** Nothing scrolls and every bar and panel is inside the viewport. */
const expectFits = async (page: Page, viewport: { width: number; height: number }) => {
  const overflow = await page.evaluate(() =>
    [document.documentElement, document.body, ...document.querySelectorAll(".ch-app, .ch-game")]
      .map((el) => ({
        el: `${el.tagName}.${el.className}`,
        over: el.scrollHeight - el.clientHeight,
      }))
      .filter((entry) => entry.over > 1),
  );
  expect(overflow).toEqual([]);
  for (const selector of ["[data-bar]", "[data-panel]", "[data-board]", ".ch-tools"]) {
    for (const box of await page
      .locator(selector)
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()))) {
      expect(box.top).toBeGreaterThanOrEqual(-1);
      expect(box.bottom).toBeLessThanOrEqual(viewport.height + 1);
      expect(box.left).toBeGreaterThanOrEqual(-1);
      expect(box.right).toBeLessThanOrEqual(viewport.width + 1);
    }
  }
};

const centreY = async (page: Page, selector: string): Promise<number> => {
  const box = await page.locator(selector).first().boundingBox();
  if (box === null) throw new Error(`${selector} has no box`);
  return box.y + box.height / 2;
};

for (const [label, viewport] of [
  ["phone", PHONE],
  ["tablet", TABLET],
  ["desktop", DESKTOP],
] as const) {
  test(`side by side on a ${label}: one shared bar at the bottom, nothing rotated`, async ({
    browser,
  }) => {
    const page = await open(browser, viewport);
    await startPass(page, true);
    await expect(page.locator("[data-bar]")).toHaveCount(0);
    await expect(page.locator('[role="toolbar"]')).toHaveCount(1);
    await expect(page.locator('[role="toolbar"] [data-tool]')).toHaveText([
      "Undo",
      "Pause",
      "Flip board",
      "Offer draw",
      "Resign",
    ]);
    await expect(page.locator(".ch-piece--rotated")).toHaveCount(0);
    await expect(page.locator('[data-panel][data-rotated="true"]')).toHaveCount(0);
    // The shared bar is the last thing on the screen, below the board.
    expect(await centreY(page, '[role="toolbar"]')).toBeGreaterThan(
      await centreY(page, "[data-board]"),
    );
    await shot(page, `${label}-side-by-side`);
    await expectFits(page, viewport);
    await move(page, "e2", "e4");
    await expect(page.locator('[data-board][data-flipped="true"]')).toHaveCount(1);
    await shot(page, `${label}-side-by-side-after-move`);
    await page.context().close();
  });

  test(`face to face on a ${label}: Black upside down, a bar under each name tag`, async ({
    browser,
  }) => {
    const page = await open(browser, viewport);
    await startPass(page, false);
    await expect(page.locator("[data-bar]")).toHaveCount(2);
    await expect(page.locator('[data-tool="flip"]')).toHaveCount(0);
    await expect(page.locator('[data-bar="top"]')).toHaveAttribute("data-rotated", "true");
    await expect(page.locator('[data-bar="bottom"]')).toHaveAttribute("data-rotated", "false");
    await expect(page.locator('[data-panel="top"]')).toHaveAttribute("data-rotated", "true");
    await expect(page.locator('[data-piece^="b"][data-rotated="true"]')).toHaveCount(16);
    await expect(page.locator('[data-piece^="w"][data-rotated="true"]')).toHaveCount(0);
    await expect(page.locator('[data-board][data-flipped="false"]')).toHaveCount(1);
    // Top bar, top name tag, board, bottom name tag, bottom bar, from the top of the screen down.
    const ys = [
      await centreY(page, '[data-bar="top"]'),
      await centreY(page, '[data-panel="top"]'),
      await centreY(page, "[data-board]"),
      await centreY(page, '[data-panel="bottom"]'),
      await centreY(page, '[data-bar="bottom"]'),
    ];
    expect([...ys].sort((a, b) => a - b)).toEqual(ys);
    await shot(page, `${label}-face-to-face`);
    await expectFits(page, viewport);
    await move(page, "e2", "e4");
    await move(page, "d7", "d5");
    await move(page, "e4", "d5");
    await expect(page.locator('[data-board][data-flipped="false"]')).toHaveCount(1);
    await expect(page.locator('[data-piece^="b"][data-rotated="true"]')).toHaveCount(15);
    await shot(page, `${label}-face-to-face-after-moves`);
    await page.context().close();
  });
}

test("a draw offered on one bar is answered on the other", async ({ browser }) => {
  const page = await open(browser, PHONE);
  await startPass(page, false);
  await page.locator('[data-bar="top"] [data-tool="draw"]').click();
  await expect(page.locator('[data-bar="top"]')).toHaveAttribute("data-draw", "sent");
  await expect(page.locator('[data-bar="bottom"]')).toHaveAttribute("data-draw", "incoming");
  await expect(page.locator('[data-bar="bottom"] [data-draw-prompt]')).toContainText(
    "Player 2 offers a draw",
  );
  await expectFits(page, PHONE);
  await shot(page, "phone-draw-offered-by-black");
  await page.locator('[data-bar="bottom"] [data-draw-answer="decline"]').click();
  await expect(page.locator('[data-bar="top"]')).toHaveAttribute("data-draw", "none");
  await page.locator('[data-bar="bottom"] [data-tool="draw"]').click();
  await expect(page.locator('[data-bar="top"]')).toHaveAttribute("data-draw", "incoming");
  await shot(page, "phone-draw-offered-by-white");
  await page.locator('[data-bar="top"] [data-draw-answer="accept"]').click();
  await expect(page.locator(".wg-sheet")).toContainText("Draw");
  await shot(page, "phone-draw-agreed");
  await page.context().close();
});

test("Black resigns from the top bar through a dialog turned toward Black", async ({ browser }) => {
  const page = await open(browser, PHONE);
  await startPass(page, false);
  await page.locator('[data-bar="top"] [data-tool="resign"]').click();
  await expect(page.locator(".wg-sheet.ch-sheet-rotated")).toBeVisible();
  await shot(page, "phone-resign-dialog-for-black");
  await page.locator(".wg-sheet").getByRole("button", { name: "Resign", exact: true }).click();
  await expect(page.locator(".wg-sheet")).toContainText("White wins");
  await shot(page, "phone-black-resigned");
  await page.context().close();
});

test("the seating choice is remembered and the Settings menu no longer offers it", async ({
  browser,
}) => {
  const page = await open(browser, PHONE);
  await startPass(page, false);
  await move(page, "e2", "e4");
  await page.getByRole("button", { name: "Back" }).click();
  // The choice is remembered for the next setup.
  await page
    .getByRole("button", { name: "Back" })
    .click()
    .catch(() => undefined);
  await page.goto(`/?qa=onboarded:1,design:classic`);
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  await page.getByRole("button", { name: "Pass and play" }).click();
  await expect(flipToggle(page)).toHaveAttribute("aria-checked", "false");
  await page.goBack();
  await page.locator('.ch-app-nav [data-route="settings"]').click();
  await page.locator('[data-settings-row="board"]').click();
  await expect(page.locator('[data-settings-section="board"]')).toBeVisible();
  await expect(page.getByText(/turn board to face player/i)).toHaveCount(0);
  await expect(page.getByRole("switch", { name: /flip board/i })).toHaveCount(0);
  await expect(page.getByRole("switch", { name: "Show evaluation bar" })).toBeVisible();
  await shot(page, "phone-settings-board-no-turn-toggle");
  await page.context().close();
});

for (const flip of [true, false]) {
  test(`the evaluation bar stays beside the board ${flip ? "side by side" : "face to face"}`, async ({
    browser,
  }) => {
    const page = await open(browser, PHONE);
    await page.locator('.ch-app-nav [data-route="settings"]').click();
    await page.locator('[data-settings-row="board"]').click();
    await page.getByRole("switch", { name: "Show evaluation bar" }).click();
    await page.locator('.ch-app-nav [data-route="home"]').click();
    await startPass(page, flip);
    const row = page.locator('[data-eval-row="true"]');
    await expect(row).toBeVisible();
    const bar = await row.locator("[data-eval-bar]").boundingBox();
    const board = await row.locator("[data-board]").boundingBox();
    expect(bar).not.toBeNull();
    expect(board).not.toBeNull();
    if (bar !== null && board !== null) expect(bar.x + bar.width).toBeLessThanOrEqual(board.x + 1);
    await shot(page, `phone-eval-bar-${flip ? "side-by-side" : "face-to-face"}`);
    await expectFits(page, PHONE);
    await page.context().close();
  });
}
