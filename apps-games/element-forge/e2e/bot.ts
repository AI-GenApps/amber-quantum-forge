import type { Page } from "@playwright/test";
import {
  applyMove,
  CATALYST,
  legalMoves,
  type Move,
  type State,
} from "@web-games/element-forge-core";

/** What the page shows right now. Tiles that slid into a merge (absorbed) are left out. */
export interface Snapshot {
  /** Core cell values, row-major: 0 empty, 1..12 a material, 13 the catalyst. */
  readonly cells: readonly number[];
  readonly moves: number;
  readonly score: number;
  readonly over: boolean;
  readonly winPrompt: boolean;
}

export const readSnapshot = (page: Page): Promise<Snapshot> =>
  page.evaluate((catalyst) => {
    const cells: number[] = Array.from({ length: 16 }, () => 0);
    for (const tile of document.querySelectorAll<HTMLElement>("[data-tile]")) {
      if (tile.dataset.absorbed === "true") continue;
      const tier = tile.dataset.tier;
      cells[Number(tile.dataset.cell)] = tier === "catalyst" ? catalyst : Number(tier) + 1;
    }
    const value = (id: string): number =>
      Number(
        (document.querySelector(`[data-stat="${id}"] .ef-stat__value`)?.textContent ?? "0").replace(
          /[^0-9]/g,
          "",
        ),
      );
    return {
      cells,
      moves: value("moves"),
      score: value("score"),
      over: document.querySelector("[data-result]") !== null,
      winPrompt: [...document.querySelectorAll("button")].some(
        (button) => button.textContent?.trim() === "Keep forging",
      ),
    };
  }, CATALYST);

export type Policy = "lookahead" | "naive" | "weak";

/** Left and down first (the bot keeps its big tiles in a corner), right and up only when forced. */
const PREFERENCE: readonly Move[] = [3, 2, 1, 0];

/** Turns in a circle (up, right, down, left): tiles stay scattered, so the game ends early. */
const spin = (moves: number, legal: readonly Move[]): Move | null => {
  for (let step = 0; step < 4; step += 1) {
    const move = (moves + step) % 4;
    if (legal.includes(move)) return move;
  }
  return null;
};

const stateOf = (cells: readonly number[], moves: number, score: number): State => ({
  board: cells,
  rng: 12345,
  moves,
  score,
  top: Math.max(0, ...cells.filter((cell) => cell < CATALYST).map((cell) => cell - 1)),
  discovered: 0,
  catalysts: 0,
});

/** Points so far, room left on the board and rows that stay ordered towards the left edge. */
const evaluate = (state: State): number => {
  let ordered = 0;
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      if ((state.board[row * 4 + col] ?? 0) >= (state.board[row * 4 + col + 1] ?? 0)) ordered += 1;
    }
  }
  return state.score + state.board.filter((cell) => cell === 0).length * 12 + ordered * 3;
};

const search = (state: State, depth: number): number => {
  const moves = legalMoves(state);
  if (moves.length === 0) return -1e6;
  if (depth === 0) return evaluate(state);
  return Math.max(...moves.map((move) => search(applyMove(state, move).state, depth - 1)));
};

const LOOKAHEAD = 2;

/**
 * The deterministic policy: a short look-ahead over the real rules (the page's board is rebuilt
 * as a core state; spawns use a fixed generator state), ties go to the preference order. The
 * naive policy takes the first legal move in preference order: a weaker, different player.
 */
export const chooseMove = (snapshot: Snapshot, policy: Policy = "lookahead"): Move | null => {
  const state = stateOf(snapshot.cells, snapshot.moves, snapshot.score);
  const legal = legalMoves(state);
  if (policy === "weak") return spin(snapshot.moves, legal);
  if (policy === "naive") return PREFERENCE.find((move) => legal.includes(move)) ?? null;
  let best: { move: Move; value: number } | null = null;
  for (const move of PREFERENCE) {
    if (!legal.includes(move)) continue;
    const value = search(applyMove(state, move).state, LOOKAHEAD);
    if (best === null || value > best.value) best = { move, value };
  }
  return best?.move ?? null;
};

// Core directions: 0 up, 1 right, 2 down, 3 left (the same numbers as the tide game).
const KEYS: Readonly<Record<number, string>> = {
  0: "ArrowUp",
  1: "ArrowRight",
  2: "ArrowDown",
  3: "ArrowLeft",
};
const VECTORS: Readonly<Record<number, readonly [number, number]>> = {
  0: [0, -90],
  1: [90, 0],
  2: [0, 90],
  3: [-90, 0],
};

export type Input = "keyboard" | "swipe";

/** One real input event sequence: a key press, or a mouse drag across the board. */
export const sendMove = async (page: Page, move: Move, input: Input): Promise<void> => {
  if (input === "keyboard") {
    await page.keyboard.press(KEYS[move] as string);
    return;
  }
  const box = await page.locator("[data-board]").boundingBox();
  if (box === null) throw new Error("the board is not on screen");
  const [dx, dy] = VECTORS[move] as readonly [number, number];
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
  /** Stop once this many moves have been played (omit to play to game over). */
  readonly moves?: number;
  /** Called when the "Forge Heart forged" sheet is up, before the bot dismisses it. */
  readonly onWin?: () => Promise<void> | void;
  /** Called after every move with the new snapshot. */
  readonly onStep?: (snapshot: Snapshot, previous: Snapshot) => Promise<void> | void;
}

export interface PlayReport {
  readonly last: Snapshot;
  /** True once a catalyst tile was seen on the board. */
  readonly sawCatalyst: boolean;
  /** True once a move merged a catalyst into a tile (the catalyst left the board). */
  readonly usedCatalyst: boolean;
  readonly won: boolean;
}

const waitForMove = async (page: Page, before: number): Promise<void> => {
  await page.waitForFunction(
    (previous) => {
      const text = document.querySelector('[data-stat="moves"] .ef-stat__value')?.textContent;
      const done = document.querySelector("[data-result]") !== null;
      return done || Number((text ?? "0").replace(/[^0-9]/g, "")) !== previous;
    },
    before,
    { timeout: 5_000 },
  );
};

/** Plays with the bot until `moves` or game over. Throws if the page and the rules disagree. */
export const playBot = async (page: Page, options: PlayOptions): Promise<PlayReport> => {
  await page.locator('[data-tile][data-absorbed="false"]').first().waitFor();
  // Keys pressed in the first frames after a screen opens can arrive before its handlers are
  // attached (Preact runs effects after the next paint): let two frames and a beat pass.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 120))),
      ),
  );
  let snapshot = await readSnapshot(page);
  let sawCatalyst = snapshot.cells.includes(CATALYST);
  let usedCatalyst = false;
  let won = false;
  for (let guard = 0; guard < 6_000; guard += 1) {
    if (snapshot.over) break;
    if (snapshot.winPrompt) {
      won = true;
      await options.onWin?.();
      await page.getByRole("button", { name: "Keep forging" }).click();
      snapshot = await readSnapshot(page);
      continue;
    }
    if (options.moves !== undefined && snapshot.moves >= options.moves) break;
    const move = chooseMove(snapshot, options.policy);
    if (move === null) {
      // No legal move: the page must be showing the game over sheet.
      await page.locator("[data-result]").waitFor({ timeout: 5_000 });
      snapshot = await readSnapshot(page);
      break;
    }
    const previous = snapshot;
    await sendMove(page, move, options.input);
    await waitForMove(page, previous.moves).catch(async (error: unknown) => {
      const now = await readSnapshot(page);
      throw new Error(
        `move ${move} did not register. before=${JSON.stringify(previous)} now=${JSON.stringify(now)} ${String(error)}`,
      );
    });
    snapshot = await readSnapshot(page);
    if (!snapshot.over && snapshot.moves === previous.moves) {
      throw new Error(`move ${move} did nothing although the core allows it`);
    }
    if (snapshot.cells.includes(CATALYST)) sawCatalyst = true;
    else if (previous.cells.includes(CATALYST)) usedCatalyst = true;
    await options.onStep?.(snapshot, previous);
  }
  return { last: snapshot, sawCatalyst, usedCatalyst, won };
};
