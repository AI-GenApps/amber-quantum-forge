import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Browser, BrowserContext, Page, TestInfo } from "@playwright/test";
import { expect } from "@playwright/test";
import { utcDateOf } from "@web-games/arcade-contract";
import {
  applyMove,
  dailySeed,
  decodeMoves,
  isOver,
  legalMoves,
  levelDef,
  levelSeed,
  type Move,
  newGame,
  type Options,
  type State,
} from "@web-games/merge-trails-core";

export const API = "http://127.0.0.1:4134";

/** Screenshots and the report summary of this milestone are committed next to the other evidence. */
export const EVIDENCE = join(
  import.meta.dirname,
  "../../../.agents/resources/2026-12-13/merge-games/merge-trails/G5",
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
  /** Seeds `Math.random`, which picks the seed of an endless run, so a run is repeatable. */
  readonly seed?: number;
  readonly reducedMotion?: boolean;
  /** Start with the network switched off (the page still loads from the dev server first). */
  readonly blockApi?: boolean;
}

/** One uid per call, so tests never meet each other's data on the shared in-memory server. */
export const freshUid = (label: string): string =>
  `e2e-${label}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** A fresh browser profile (its own storage) that signs in as `options.uid`. */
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
  await context.addInitScript(
    ({ uid, seed }) => {
      try {
        if (!localStorage.getItem("arcade.merge-trails.online.fake-uid")) {
          localStorage.setItem("arcade.merge-trails.online.fake-uid", uid);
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
  if (options.blockApi === true) {
    await context.route(`${API}/**`, (route) => route.abort("connectionrefused"));
  }
  const page = await context.newPage();
  return { context, page, info, uid: options.uid };
};

export const screen = (page: Page, name: string) => page.locator(`[data-screen="${name}"]`);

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

/**
 * A screenshot into the evidence folder. Screens scroll inside `#app` (the page itself never
 * scrolls), so `fullPage` grows the viewport to the content height for the picture and restores it.
 */
export const shot = async (
  player: Player,
  name: string,
  options: { readonly fullPage?: boolean } = {},
): Promise<void> => {
  const { page } = player;
  const dir = join(EVIDENCE, viewportName(player.info));
  mkdirSync(dir, { recursive: true });
  // Let transitions and fading effects settle so the picture shows a resting screen.
  await page.waitForTimeout(700);
  const size = page.viewportSize();
  if (options.fullPage === true && size) {
    const height = await page.evaluate(() => document.getElementById("app")?.scrollHeight ?? 0);
    if (height > size.height) await page.setViewportSize({ width: size.width, height });
    await page.waitForTimeout(150);
    await page.screenshot({ path: join(dir, `${name}.png`) });
    await page.setViewportSize(size);
    return;
  }
  await page.screenshot({ path: join(dir, `${name}.png`) });
};

export const resetServer = async (): Promise<void> => {
  const response = await fetch(`${API}/dev/reset`, { method: "POST" });
  expect(response.ok).toBe(true);
};

export const back = async (page: Page): Promise<void> => {
  await page.getByRole("button", { name: "Back", exact: true }).click();
};

// ---------------------------------------------------------------------------------------------
// The bot. It plays real input events (a touch swipe on the phone, a mouse drag on the desktop,
// or the keyboard) and, after every move, checks that the board in the DOM equals the board the
// headless core computes for the same seed. Move lists come from the core (a level's stored
// solution, or a walk to a dead end), never from the app's own state.
// ---------------------------------------------------------------------------------------------

export const stat = async (page: Page, name: "score" | "best" | "moves"): Promise<string> =>
  (await page.getByTestId(`stat-${name}`).innerText()).trim();

/** The board as the app shows it: one number per cell, in the core's own cell codes. */
export const readBoard = async (page: Page): Promise<number[]> =>
  page.evaluate(() => {
    const board = document.querySelector(".mt-board");
    if (!board) return [];
    const size = Number(board.getAttribute("data-size"));
    const code = (name: string): number => {
      if (name === "Key") return 13;
      if (name === "Stone") return 20;
      if (name === "Ice") return 21;
      if (name === "Lock") return 22;
      return Number(name.replace("Tier ", ""));
    };
    const cells = new Array<number>(size * size).fill(0);
    for (const node of board.querySelectorAll('.mt-cells [role="img"], .mt-tiles [role="img"]')) {
      const match = /^(.+), row (\d+), column (\d+)$/.exec(node.getAttribute("aria-label") ?? "");
      if (!match) continue;
      const index = (Number(match[2]) - 1) * size + (Number(match[3]) - 1);
      cells[index] = code(match[1] as string);
    }
    return cells;
  });

const KEYS = ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"] as const;
const SWIPE_PX = 90;

/** One swipe: a real touch gesture on the phone, a mouse drag on the desktop. */
export const swipe = async (player: Player, move: Move): Promise<void> => {
  const { page, info } = player;
  const box = await page.locator(".mt-board").boundingBox();
  if (!box) throw new Error("the board is not on screen");
  const dx = [0, SWIPE_PX, 0, -SWIPE_PX][move] as number;
  const dy = [-SWIPE_PX, 0, SWIPE_PX, 0][move] as number;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  if (isTouch(info)) {
    const cdp = await player.context.newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", px: number, py: number) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x: px, y: py, id: 1 }],
      });
    await touch("touchStart", x, y);
    for (const step of [0.3, 0.6, 1]) await touch("touchMove", x + dx * step, y + dy * step);
    await touch("touchEnd", x + dx, y + dy);
    await cdp.detach();
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (const step of [0.3, 0.6, 1]) await page.mouse.move(x + dx * step, y + dy * step);
    await page.mouse.up();
  }
};

export type Via = "swipe" | "keys";

/** The state after a move the bot knows is legal. */
const stepOf = (state: State, move: Move): State => applyMove(state, move).state;

/** The core state of a game that starts with `seed` and `options`, after `moves`. */
export const stateAfter = (seed: number, options: Options, moves: readonly Move[]): State => {
  let state = newGame(seed, options);
  for (const move of moves) state = stepOf(state, move);
  return state;
};

/**
 * Plays `moves` from the board the game is on now (`before` moves already played, seed and
 * options known), one real input at a time. After every move the Moves counter must advance and
 * the board in the DOM must equal the core's board.
 */
export const playMoves = async (
  player: Player,
  start: { readonly seed: number; readonly options: Options; readonly played: readonly Move[] },
  moves: readonly Move[],
  via: Via,
): Promise<Move[]> => {
  const { page } = player;
  const played = [...start.played];
  for (const move of moves) {
    if (via === "swipe") await swipe(player, move);
    else await page.keyboard.press(KEYS[move] as string);
    played.push(move);
    await expect(page.getByTestId("stat-moves")).toHaveText(new RegExp(`^${played.length}(\\s|$)`));
    const expected = stateAfter(start.seed, start.options, played);
    const shown = await readBoard(page);
    expect(shown, `board after move ${played.length}`).toEqual([...expected.cells]);
    if (isOver(expected)) break;
  }
  return played;
};

/** The stored winning move list of a level. */
export const solutionOf = (level: number): Move[] => {
  const decoded = decodeMoves(levelDef(level).solution);
  if (!decoded.ok) throw new Error(`level ${level} has no solution`);
  return [...decoded.moves];
};

export const levelStart = (level: number) => ({
  seed: levelSeed(level),
  options: { mode: "level", level } as Options,
  played: [] as Move[],
});

export const resultSheet = (page: Page) =>
  page.getByRole("dialog", {
    name: /Level \d+ cleared|Level lost|Daily Trail finished|Run ended|No moves left/,
  });

/**
 * Waits until the game screen is up and listening: Preact attaches the board's key and swipe
 * handlers in an effect after the first paint, so input sent in that same instant would be lost.
 */
export const gameReady = async (page: Page): Promise<void> => {
  await expect(screen(page, "game")).toBeVisible();
  await expect(page.locator(".mt-board")).toBeVisible();
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 150)));
      }),
  );
};

/** Opens the level from the level map (it must be unlocked). */
export const openLevel = async (page: Page, level: number): Promise<void> => {
  await page.getByRole("button", { name: "Campaign" }).click();
  await expect(screen(page, "levels")).toBeVisible();
  await page.locator(`[data-level="${level}"]`).click();
  await gameReady(page);
};

export interface LevelHooks {
  /** Called when a level has just opened, before its first move. */
  readonly start?: (level: number) => Promise<void>;
  /** Called after about half of the level's moves. */
  readonly mid?: (level: number) => Promise<void>;
}

/**
 * Wins levels `from..to` in order with the stored solutions, using the keyboard, and moves on with
 * "Next level". Leaves the result sheet of level `to` open. The game must be on level `from`.
 */
export const clearLevels = async (
  player: Player,
  from: number,
  to: number,
  hooks: LevelHooks = {},
): Promise<void> => {
  const { page } = player;
  for (let level = from; level <= to; level += 1) {
    const solution = solutionOf(level);
    const half = Math.ceil(solution.length / 2);
    await hooks.start?.(level);
    const start = levelStart(level);
    const played = await playMoves(player, start, solution.slice(0, half), "keys");
    await hooks.mid?.(level);
    await playMoves(player, { ...start, played }, solution.slice(half), "keys");
    await expect(resultSheet(page)).toContainText(`Level ${level} cleared`);
    if (level < to) {
      await page.getByRole("button", { name: "Next level" }).click();
      await expect(page.getByRole("heading", { level: 1 })).toContainText(`Level ${level + 1}`);
      await gameReady(page);
    }
  }
};

/** The core's daily board for the date the browser thinks it is. */
export const todaysDaily = () => {
  const date = utcDateOf(Date.now());
  return { date, seed: dailySeed(date), options: { mode: "daily" } as Options };
};

/**
 * A walk that ends the daily board: swipe left, up, down, right in turn, skipping a direction that
 * would not move anything. Each step is legal, so the walk replays exactly in the app.
 */
export const dailyWalk = (
  seed: number,
  options: Options,
  order: readonly Move[] = [3, 0, 2, 1],
  cap = 600,
): Move[] => {
  let state = newGame(seed, options);
  const moves: Move[] = [];
  let turn = 0;
  while (!isOver(state) && moves.length < cap) {
    const legal = legalMoves(state);
    let move = legal[0] as Move;
    for (let k = 0; k < order.length; k += 1) {
      const candidate = order[(turn + k) % order.length] as Move;
      if (legal.includes(candidate)) {
        move = candidate;
        turn += k + 1;
        break;
      }
    }
    moves.push(move);
    state = stepOf(state, move);
  }
  return moves;
};

/** Plays today's daily board to its end through the app and leaves its result sheet open. */
export const playDaily = async (
  player: Player,
  order?: readonly Move[],
): Promise<{ score: number; moves: number }> => {
  const { page } = player;
  const daily = todaysDaily();
  const walk = dailyWalk(daily.seed, daily.options, order);
  await playMoves(player, { ...daily, played: [] }, walk, "keys");
  await expect(resultSheet(page)).toContainText("Daily Trail finished");
  return { score: stateAfter(daily.seed, daily.options, walk).score, moves: walk.length };
};

/**
 * A bot that reads nothing but the Moves counter: it tries left, up, down, right in turn, keeps a
 * direction that moved something and stops when no direction moves anything any more (the game is
 * over) or after `cap` moves. Returns the moves played.
 */
export const playUntilStuck = async (player: Player, cap = 700): Promise<number> => {
  const { page } = player;
  const order = [3, 0, 2, 1];
  let moves = Number.parseInt(await stat(page, "moves"), 10);
  let turn = 0;
  let idle = 0;
  while (idle < 4 && moves < cap) {
    await page.keyboard.press(KEYS[order[turn % 4] as number] as string);
    turn += 1;
    // The counter updates in the same frame as the key press; a short poll covers slow frames.
    let next = moves;
    for (let wait = 0; wait < 6 && next === moves; wait += 1) {
      await page.waitForTimeout(wait === 0 ? 0 : 25);
      next = Number.parseInt(await stat(page, "moves"), 10);
    }
    idle = next === moves ? idle + 1 : 0;
    moves = next;
  }
  return moves;
};
