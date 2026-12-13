import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { type Browser, type BrowserContext, expect, type Page, test } from "@playwright/test";

/// The Daily memory challenge against the e2e API stand-in (real routes, in-memory store, fake
/// sign-in): two players score the same day, the board lists them, and the offline, error and
/// own-row-pinned states are shown with scripted answers.
const SHOTS = join(
  import.meta.dirname,
  "../../../.agents/resources/2026-12-13/chess-play-modes/M10",
);
mkdirSync(SHOTS, { recursive: true });

const MOBILE = { width: 390, height: 844 } as const;
const TYPE_OF = "_pnbrqk";
const BOARD_URL = "**/api/games/chess/training/daily/*/leaderboard*";
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET,POST,OPTIONS",
};

/** Lets screen transitions finish first, so a frame is never captured mid fade-in. */
const shot = async (page: Page, name: string) => {
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => null))),
  );
  await page.screenshot({ path: join(SHOTS, `${name}.png`) });
};

interface Player {
  readonly page: Page;
  readonly context: BrowserContext;
}

const openHub = async (browser: Browser, design = "classic"): Promise<Player> => {
  const context = await browser.newContext({ viewport: MOBILE, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.goto(`/?qa=reset:1,onboarded:1,design:${design}&tseed=7`);
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  await page.locator("[data-training-card]").click();
  await expect(page.locator('[data-screen="training"]')).toBeVisible();
  return { page, context };
};

const paletteId = (code: string): string => `${code[0]}${TYPE_OF.indexOf(code[1] ?? "")}`;

/** Plays today's challenge; `share` of the pieces are put back right, the rest stay missing. */
const playDaily = async ({ page }: Player, share: number): Promise<void> => {
  await page.getByRole("button", { name: "Play today's challenge" }).click();
  await expect(page.locator('[data-run-phase="memorize"]')).toBeVisible();
  const target = await page.locator("[data-train-piece]").evaluateAll((nodes) =>
    nodes.map((node) => ({
      square: node.getAttribute("data-train-piece") ?? "",
      code: node.querySelector("[data-piece]")?.getAttribute("data-piece") ?? "",
    })),
  );
  await page.getByRole("button", { name: "I am ready" }).click();
  await expect(page.locator('[data-run-phase="reconstruct"]')).toBeVisible();
  const count = Math.max(1, Math.round(target.length * share));
  for (const piece of target.slice(0, count)) {
    await page.locator(`[data-palette-piece="${paletteId(piece.code)}"]`).click();
    await page.locator(`.ch-train-board [data-square="${piece.square}"]`).click();
  }
  await page.getByRole("button", { name: /^Submit/ }).click();
  await expect(page.locator('[data-run-phase="analyze"]')).toBeVisible();
};

const openBoardFromResult = async ({ page }: Player): Promise<void> => {
  await page.getByRole("button", { name: "Leaderboard", exact: true }).click();
  await expect(page.locator('[data-screen="trainingLeaderboard"]')).toBeVisible();
};

const names = (page: Page): Promise<string[]> =>
  page.locator("[data-lb-row] .ch-lb-nick").allTextContents();

const ownName = async (page: Page): Promise<string> =>
  (await page.locator('[data-you="true"] .ch-lb-nick').first().textContent()) ?? "";

test("two players score the Daily and both see the board with their own row marked", async ({
  browser,
}) => {
  const ada = await openHub(browser);
  await playDaily(ada, 0.5);
  await expect(ada.page.locator('[data-upload-status="done"]')).toContainText("rank");
  await shot(ada.page, "result-uploaded");
  await openBoardFromResult(ada);
  await expect(ada.page.locator('[data-you="true"]')).toHaveCount(1);
  const adaName = await ownName(ada.page);
  expect(adaName).toMatch(/\w+/);
  await shot(ada.page, "board-first-player");

  const bo = await openHub(browser, "studio");
  await playDaily(bo, 1);
  await expect(bo.page.locator('[data-upload-status="done"]')).toBeVisible();
  await openBoardFromResult(bo);
  await expect(bo.page.locator('[data-you="true"]')).toHaveCount(1);
  const boName = await ownName(bo.page);
  await expect(bo.page.locator('[data-lb-row="1"]')).toHaveAttribute("data-you", "true");
  await shot(bo.page, "board-second-player-studio");

  // Ada reloads her board: the better player is above her, both with usernames.
  await ada.page.getByRole("tab", { name: "Yesterday" }).click();
  await expect(ada.page.locator('[data-lb-state="empty"]')).toContainText(
    "Nobody scored yesterday",
  );
  await shot(ada.page, "board-yesterday-empty");
  await ada.page.getByRole("tab", { name: "Today" }).click();
  await expect(ada.page.locator('[data-lb-row="2"]')).toBeVisible();
  const list = await names(ada.page);
  expect(list.indexOf(boName)).toBeGreaterThanOrEqual(0);
  expect(list.indexOf(boName)).toBeLessThan(list.indexOf(adaName));
  await expect(ada.page.locator("[data-lb-row][data-you='true']")).toContainText("You");
  await shot(ada.page, "board-today-both");

  // Back from the board lands on the hub, whose Daily card has the same entry point.
  await ada.page.getByRole("button", { name: "Back" }).click();
  await expect(ada.page.locator('[data-screen="training"]')).toBeVisible();
  await ada.page.locator('[data-slot="daily-leaderboard"] button').click();
  await expect(ada.page.locator('[data-screen="trainingLeaderboard"]')).toBeVisible();
  await expect(ada.page.locator('[data-you="true"]')).toHaveCount(1);
  await ada.context.close();
  await bo.context.close();
});

test("a result scored offline waits, then uploads when the network returns", async ({
  browser,
}) => {
  const player = await openHub(browser);
  const { page, context } = player;
  await page.getByRole("button", { name: "Play today's challenge" }).click();
  await page.getByRole("button", { name: "I am ready" }).click();
  await context.setOffline(true);
  await page.locator("[data-palette-piece]").first().click();
  await page.locator('.ch-train-board [data-square="a1"]').click();
  await page.getByRole("button", { name: /^Submit/ }).click();
  await expect(page.locator('[data-run-phase="analyze"]')).toBeVisible();
  await expect(page.locator('[data-upload-status="queued"]')).toHaveText(
    "Will upload when you're online",
  );
  await expect(page.locator("[data-accuracy-value]")).toBeVisible();
  await shot(page, "result-offline-queued");

  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.locator('[data-upload-status="done"]')).toBeVisible();
  await shot(page, "result-uploaded-after-retry");
  await context.close();
});

test("the board shows error, offline and own-row-pinned states", async ({ browser }) => {
  const player = await openHub(browser);
  const { page, context } = player;
  await page.locator('[data-slot="daily-leaderboard"] button').click();
  await expect(page.locator('[data-screen="trainingLeaderboard"]')).toBeVisible();
  // The stand-in is shared by every test of the run, so today's board may already have rows.
  await expect(page.locator("[data-lb-state], [data-lb-table]").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Play today's challenge" })).toBeVisible();
  await shot(page, "board-today-not-played");

  // The server fails: a message and a way to try again.
  await page.route(BOARD_URL, async (route) => {
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: CORS });
      return;
    }
    await route.fulfill({
      status: 503,
      headers: CORS,
      contentType: "application/json",
      body: JSON.stringify({ error: { code: "chess_unavailable", message: "down" } }),
    });
  });
  await page.getByRole("tab", { name: "Yesterday" }).click();
  await expect(page.locator('[data-lb-state="error"]')).toBeVisible();
  await shot(page, "board-error");

  // The device is offline: its own message.
  await page.unroute(BOARD_URL);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator('[data-lb-state="offline"]')).toBeVisible();
  await shot(page, "board-offline");
  await context.setOffline(false);

  // A full board with the player below the top 50: the own row is pinned under it.
  const entries = Array.from({ length: 50 }, (_, index) => ({
    rank: index + 1,
    nickname: `rival_${String(index + 1).padStart(2, "0")}`,
    accuracy: 100 - Math.floor(index / 4),
    durationMs: 18_000 + index * 700,
    you: false,
  }));
  await page.route(BOARD_URL, async (route) => {
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: CORS });
      return;
    }
    await route.fulfill({
      status: 200,
      headers: CORS,
      contentType: "application/json",
      body: JSON.stringify({
        date: "2026-12-13",
        generatorVersion: 1,
        entries,
        you: {
          date: "2026-12-13",
          accuracy: 38,
          durationMs: 95_000,
          rank: 73,
          createdAt: "2026-12-13T09:00:00.000Z",
        },
      }),
    });
  });
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator('[data-lb-row="50"]')).toBeVisible();
  const pinned = page.locator('tfoot [data-pinned="true"]');
  await expect(pinned).toContainText("73");
  await expect(pinned).toContainText("You");
  await expect(pinned).toContainText("1m 35s");
  await page.locator(".ch-outlet").evaluate((el) => el.scrollTo(0, 400));
  await expect(pinned).toBeInViewport();
  await shot(page, "board-own-row-pinned");
  await context.close();
});
