import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Browser, BrowserContext, Page, TestInfo } from "@playwright/test";
import { test as base, expect } from "@playwright/test";

const opened: BrowserContext[] = [];

/** Playwright's `test`, closing every browser context a test opened with `launch`. */
export const test = base.extend<{ cleanup: undefined }>({
  cleanup: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright fixtures take a destructured first argument
    async ({}, use) => {
      await use(undefined);
      await Promise.all(opened.splice(0).map((context) => context.close().catch(() => undefined)));
    },
    { auto: true },
  ],
});

export { expect };

export const API = "http://127.0.0.1:4133";
export const COLUMNS = 5;
export const ROWS = 7;

/** Screenshots and the report summary of this milestone are committed next to the other evidence. */
export const EVIDENCE = join(
  import.meta.dirname,
  "../../../.agents/resources/2026-12-13/merge-games/drop-fuse/G5",
);

/** `390` for the phone project, `1280` for the desktop one. */
export const viewportName = (info: TestInfo): "390" | "1280" =>
  info.project.name.startsWith("phone") ? "390" : "1280";

export const isTouch = (info: TestInfo): boolean => info.project.use.hasTouch === true;

export interface Player {
  readonly context: BrowserContext;
  readonly page: Page;
  readonly info: TestInfo;
  readonly uid: string;
}

export interface LaunchOptions {
  /** The fake sign-in name: the same uid in a second context is the same player on another device. */
  readonly uid: string;
  /** Seeds `Math.random`, which picks the seed of a classic game, so a run is repeatable. */
  readonly seed?: number;
  readonly reducedMotion?: boolean;
}

/** One uid per call, so tests never meet each other's data on the shared in-memory server. */
export const freshUid = (label: string): string =>
  `e2e-${label}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const launch = async (
  browser: Browser,
  info: TestInfo,
  options: LaunchOptions,
): Promise<Player> => {
  const use = info.project.use;
  const context = await browser.newContext({
    ...(use.viewport ? { viewport: use.viewport } : {}),
    isMobile: use.isMobile ?? false,
    hasTouch: use.hasTouch ?? false,
    deviceScaleFactor: use.deviceScaleFactor ?? 1,
    reducedMotion: options.reducedMotion === true ? "reduce" : "no-preference",
  });
  opened.push(context);
  await context.addInitScript(
    ({ uid, seed }) => {
      try {
        if (!localStorage.getItem("arcade.drop-fuse.online.fake-uid")) {
          localStorage.setItem("arcade.drop-fuse.online.fake-uid", uid);
        }
      } catch {
        // Storage can be blocked; the app then simply starts fresh.
      }
      if (seed !== undefined) {
        // mulberry32: a repeatable stand-in for Math.random.
        let a = seed >>> 0;
        Math.random = () => {
          a = (a + 0x6d2b79f5) | 0;
          let t = Math.imul(a ^ (a >>> 15), 1 | a);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      }
    },
    { uid: options.uid, seed: options.seed },
  );
  const page = await context.newPage();
  return { context, page, info, uid: options.uid };
};

/** Opens the app, skips the first-run tour with its Skip button, and waits for the home screen. */
export const openHome = async (player: Player): Promise<void> => {
  const { page } = player;
  await page.goto("/");
  await expect(page.locator('[data-screen="onboarding"], [data-screen="home"]')).toBeVisible();
  if (await screen(page, "onboarding").isVisible()) {
    await page.getByRole("button", { name: "Skip" }).click();
  }
  await expect(screen(page, "home")).toBeVisible();
};

/** Text that sticks out of the viewport, and pages that scroll sideways: both are layout bugs. */
export const layoutProblems = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const found: string[] = [];
    const doc = document.documentElement;
    if (doc.scrollWidth > width)
      found.push(`page scrolls sideways (${doc.scrollWidth} > ${width})`);
    for (const el of Array.from(document.body.querySelectorAll<HTMLElement>("*"))) {
      if (el.closest(".df-fx, .df-tiles, .df-ghost, .df-backdrop, svg, [aria-hidden='true']"))
        continue;
      const hasText = Array.from(el.childNodes).some(
        (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "",
      );
      if (!hasText) continue;
      const box = el.getBoundingClientRect();
      if (box.width <= 2 || box.height <= 2) continue; // visually hidden (screen-reader) text
      if (box.left < -1 || box.right > width + 1) {
        found.push(
          `"${(el.textContent ?? "").trim().slice(0, 40)}" spans ${Math.round(box.left)}..${Math.round(box.right)} of ${width}`,
        );
      }
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== "visible") {
        found.push(`"${(el.textContent ?? "").trim().slice(0, 40)}" is clipped inside its box`);
      }
    }
    return found;
  });

/** Saves the evidence picture after checking that nothing on screen overflows or is clipped. */
export const shot = async (player: Player, name: string): Promise<void> => {
  const dir = join(EVIDENCE, viewportName(player.info));
  mkdirSync(dir, { recursive: true });
  // Let transitions and fading effects settle so the picture shows a resting screen.
  await player.page.waitForTimeout(450);
  expect(await layoutProblems(player.page), `layout of ${name}`).toEqual([]);
  await player.page.screenshot({ path: join(dir, `${name}.png`) });
};

export const screen = (page: Page, name: string) => page.locator(`[data-screen="${name}"]`);

export const resetServer = async (): Promise<void> => {
  const response = await fetch(`${API}/dev/reset`, { method: "POST" });
  expect(response.ok).toBe(true);
};

/** The visible tools row of home: Statistics, How to play, Settings, Credits. */
export const goHomeTool = async (page: Page, name: string): Promise<void> => {
  await page.locator(".df-tool", { hasText: name }).click();
};

export const back = async (page: Page): Promise<void> => {
  await page.getByRole("button", { name: "Go back" }).click();
};

// ---------------------------------------------------------------------------------------------
// The bot: reads the board through the column labels the app itself shows to players and plays
// with real taps or clicks. No game internals, no shortcuts into the app.
// ---------------------------------------------------------------------------------------------

export interface ColumnView {
  readonly column: number;
  readonly filled: number;
  readonly fuses: boolean;
  readonly overflows: boolean;
}

export const readColumns = async (page: Page): Promise<ColumnView[]> => {
  const labels = await page
    .locator(".df-column")
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("aria-label") ?? ""));
  return labels.map((label, column) => ({
    column,
    filled: Number(/(\d+) of \d+ filled/.exec(label)?.[1] ?? "0"),
    fuses: /Fuses into/.test(label),
    overflows: /Overflow/.test(label),
  }));
};

export type Strategy = "build" | "sabotage";

/** `build` chases fuses and keeps columns low; `sabotage` stacks the fullest column until it overflows. */
export const choose = (columns: readonly ColumnView[], strategy: Strategy): number => {
  const first = columns[0] as ColumnView;
  if (strategy === "build") {
    const fuse = columns.find((c) => c.fuses);
    if (fuse) return fuse.column;
    const safe = columns.filter((c) => !c.overflows);
    return safe.reduce((best, c) => (c.filled < best.filled ? c : best), safe[0] ?? first).column;
  }
  const overflow = columns.find((c) => c.overflows);
  if (overflow) return overflow.column;
  const plain = columns.filter((c) => !c.fuses);
  const pool = plain.length > 0 ? plain : columns;
  return pool.reduce((best, c) => (c.filled > best.filled ? c : best), pool[0] ?? first).column;
};

export const readNumber = async (page: Page, testId: string): Promise<number> =>
  Number(await page.getByTestId(testId).innerText());

export const resultDialog = (page: Page) =>
  page.getByRole("dialog", { name: /Game over|Daily result/ });

/** The board is locked: the game ended (the result sheet follows after a short beat). */
export const gameEnded = async (page: Page): Promise<boolean> =>
  (await resultDialog(page).isVisible()) || (await page.locator(".df-column").first().isDisabled());

/** Taps (touch project) or clicks (desktop project) one column of the board. */
export const dropInto = async (player: Player, column: number): Promise<void> => {
  const target = player.page.locator(`.df-column[data-column="${column}"]`);
  if (isTouch(player.info)) await target.tap();
  else await target.click();
};

/** One bot move; resolves once the move counter moved or the result sheet is up. */
export const botMove = async (player: Player, strategy: Strategy): Promise<void> => {
  const { page } = player;
  const before = await readNumber(page, "moves");
  await dropInto(player, choose(await readColumns(page), strategy));
  await expect
    .poll(async () => {
      if (await gameEnded(page)) return "over";
      return (await readNumber(page, "moves")) !== before ? "moved" : "waiting";
    })
    .not.toBe("waiting");
};

/** Plays `moves` bot moves, stopping early if the game ended. Returns the moves played. */
export const play = async (player: Player, strategy: Strategy, moves: number): Promise<number> => {
  let played = 0;
  while (played < moves && !(await gameEnded(player.page))) {
    await botMove(player, strategy);
    played += 1;
  }
  return played;
};

/** Plays until the result sheet opens; fails after `limit` moves. */
export const playToGameOver = async (
  player: Player,
  buildMoves = 0,
  limit = 400,
): Promise<number> => {
  let played = await play(player, "build", buildMoves);
  while (!(await gameEnded(player.page))) {
    if (played >= limit) throw new Error(`no game over after ${limit} moves`);
    await botMove(player, "sabotage");
    played += 1;
  }
  await expect(resultDialog(player.page)).toBeVisible();
  return played;
};

/** The board as a player sees it: every tile with its column, row and tier, in a stable order. */
export const readTiles = async (page: Page): Promise<string[]> => {
  const tiles = await page.locator(".df-tile").evaluateAll((nodes) =>
    nodes.map((node) => {
      const el = node as HTMLElement;
      return `${el.dataset.col}:${el.dataset.row}=${el.dataset.tier}`;
    }),
  );
  return tiles.sort();
};

/** Home to a classic game in progress (starts one when there is none). */
export const startClassic = async (player: Player): Promise<void> => {
  const { page } = player;
  await page.getByRole("button", { name: "New game" }).click();
  await expect(screen(page, "game")).toBeVisible();
};
