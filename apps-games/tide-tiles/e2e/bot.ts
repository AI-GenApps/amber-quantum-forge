import type { Page } from "@playwright/test";
import {
  applyMove,
  isFrozenCell,
  legalMoves,
  type Move,
  type State,
} from "@web-games/tide-tiles-core";

/** What the page shows right now. Ghost tiles (a slide in flight) are left out. */
export interface Snapshot {
  readonly cells: readonly number[];
  readonly tide: number;
  readonly swipes: number;
  readonly score: number;
  readonly over: boolean;
  readonly winPrompt: boolean;
}

export const readSnapshot = (page: Page): Promise<Snapshot> =>
  page.evaluate(() => {
    const cells: number[] = Array.from({ length: 16 }, () => 0);
    for (const tile of document.querySelectorAll<HTMLElement>("[data-tile]")) {
      if (tile.classList.contains("tt-tile--ghost")) continue;
      cells[Number(tile.dataset.cell)] = Number(tile.dataset.tier);
    }
    const value = (id: string): string =>
      document.querySelector(`[data-stat="${id}"] .tt-stat-value`)?.textContent ?? "0";
    const board = document.querySelector<HTMLElement>("[data-board]");
    const keep = [...document.querySelectorAll("button")].some(
      (b) => b.textContent?.trim() === "Keep sliding",
    );
    return {
      cells,
      tide: Number(board?.dataset.tide ?? 0),
      swipes: Number(value("swipes").replace(/[^0-9]/g, "")),
      score: Number(value("score").replace(/[^0-9]/g, "")),
      over: document.querySelector("[data-result]") !== null,
      winPrompt: keep,
    };
  });

/** Left and down first (the bot keeps its big tiles in a corner), right and up only when forced. */
const PREFERENCE: readonly Move[] = [3, 2, 1, 0];
const LOOKAHEAD = 2;

export type Policy = "lookahead" | "naive";

const openCount = (state: State): number =>
  state.board.filter((tier, cell) => tier === 0 && !isFrozenCell(state.tide, cell)).length;

/** Points so far, room left above the water and rows that stay ordered towards the left edge. */
const evaluate = (state: State): number => {
  let ordered = 0;
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      if ((state.board[row * 4 + col] ?? 0) >= (state.board[row * 4 + col + 1] ?? 0)) ordered += 1;
    }
  }
  return state.score + openCount(state) * 12 + ordered * 3;
};

const search = (state: State, depth: number): number => {
  const moves = legalMoves(state);
  if (moves.length === 0) return -1e6;
  if (depth === 0) return evaluate(state);
  return Math.max(...moves.map((move) => search(applyMove(state, move).state, depth - 1)));
};

/**
 * The deterministic policy: a short look-ahead over the real rules (the page's board is rebuilt
 * as a core state; spawns use a fixed generator state), ties go to the preference order.
 */
export const chooseMove = (snapshot: Snapshot, policy: Policy = "lookahead"): Move | null => {
  const state: State = {
    rng: 12345,
    board: snapshot.cells,
    swipes: snapshot.swipes,
    tide: snapshot.tide,
    score: snapshot.score,
    top: Math.max(...snapshot.cells),
  };
  const legal = legalMoves(state);
  // The naive policy takes the first legal move in preference order: a weaker, different player.
  if (policy === "naive") return PREFERENCE.find((move) => legal.includes(move)) ?? null;
  let best: { move: Move; value: number } | null = null;
  for (const move of PREFERENCE) {
    if (!legal.includes(move)) continue;
    const value = search(applyMove(state, move).state, LOOKAHEAD);
    if (best === null || value > best.value) best = { move, value };
  }
  return best?.move ?? null;
};

const KEYS: Readonly<Record<Move, string>> = {
  0: "ArrowUp",
  1: "ArrowRight",
  2: "ArrowDown",
  3: "ArrowLeft",
};
const VECTORS: Readonly<Record<Move, readonly [number, number]>> = {
  0: [0, -90],
  1: [90, 0],
  2: [0, 90],
  3: [-90, 0],
};

export type Input = "keyboard" | "swipe";

/** One real input event sequence: a key press, or a mouse drag across the board. */
export const sendMove = async (page: Page, move: Move, input: Input): Promise<void> => {
  if (input === "keyboard") {
    await page.keyboard.press(KEYS[move]);
    return;
  }
  const box = await page.locator("[data-board]").boundingBox();
  if (box === null) throw new Error("the board is not on screen");
  const [dx, dy] = VECTORS[move];
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x - dx / 2, y - dy / 2);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 });
  await page.mouse.up();
};

export interface PlayOptions {
  readonly input: Input;
  readonly policy?: Policy;
  /** Stop after this many swipes (omit to play to game over). */
  readonly swipes?: number;
  /** Called after every swipe with the new snapshot. */
  readonly onStep?: (snapshot: Snapshot, previous: Snapshot) => Promise<void> | void;
}

export interface PlayReport {
  readonly last: Snapshot;
  readonly maxTide: number;
  readonly receded: boolean;
  readonly won: boolean;
}

const waitForSwipe = async (page: Page, before: number): Promise<void> => {
  await page.waitForFunction(
    (previous) => {
      const text = document.querySelector('[data-stat="swipes"] .tt-stat-value')?.textContent;
      const done = document.querySelector("[data-result]") !== null;
      return done || Number((text ?? "0").replace(/[^0-9]/g, "")) !== previous;
    },
    before,
    { timeout: 5_000 },
  );
};

/** Plays with the bot until `swipes` or game over. Throws if the page and the rules disagree. */
export const playBot = async (page: Page, options: PlayOptions): Promise<PlayReport> => {
  await page.locator("[data-tile]").first().waitFor();
  let snapshot = await readSnapshot(page);
  let maxTide = snapshot.tide;
  let receded = false;
  let won = false;
  for (let guard = 0; guard < 4_000; guard += 1) {
    if (snapshot.over) break;
    if (snapshot.winPrompt) {
      won = true;
      await page.getByRole("button", { name: "Keep sliding" }).click();
      snapshot = await readSnapshot(page);
      continue;
    }
    if (options.swipes !== undefined && snapshot.swipes >= options.swipes) break;
    const move = chooseMove(snapshot, options.policy);
    if (move === null) {
      // No legal move: the page must be showing the game over sheet.
      await page.locator("[data-result]").waitFor({ timeout: 5_000 });
      snapshot = await readSnapshot(page);
      break;
    }
    const previous = snapshot;
    await sendMove(page, move, options.input);
    await waitForSwipe(page, previous.swipes);
    snapshot = await readSnapshot(page);
    if (!snapshot.over && snapshot.swipes === previous.swipes) {
      throw new Error(`move ${move} did nothing although the core allows it`);
    }
    maxTide = Math.max(maxTide, snapshot.tide);
    if (snapshot.tide < previous.tide) receded = true;
    await options.onStep?.(snapshot, previous);
  }
  return { last: snapshot, maxTide, receded, won };
};
