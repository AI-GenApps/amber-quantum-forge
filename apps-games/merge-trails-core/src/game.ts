import { IllegalMoveError, type StepResult } from "@web-games/arcade-contract";
import { canSlide, finishMove, slide } from "./board";
import { generateDailyBoard } from "./daily-board";
import { type LevelBase, levelDef } from "./levels";
import { parseRows } from "./levels/parse";
import { highestTier, OPEN_RULES, rulesFor, statusOf } from "./rules";
import { spawnTile } from "./spawn";
import {
  DIRECTIONS,
  EMPTY,
  ICE_POINTS,
  LOCK_POINTS,
  type Move,
  type Options,
  type Rules,
  type State,
  type TrailEvent,
} from "./types";

export const DAILY_OPTIONS: Options = { mode: "daily" };

const sizeOption = (size: number | undefined): number => {
  if (size === undefined) return 4;
  if (size !== 4 && size !== 5) throw new RangeError(`size must be 4 or 5, got ${size}`);
  return size;
};

const finalState = (state: Omit<State, "status" | "stars">, rules: Rules): State => ({
  ...state,
  ...statusOf(state, rules),
});

/** The first state of a game on `cells`, after the starting spawns the mode asks for. */
const start = (
  base: Pick<State, "mode" | "level" | "size" | "cells" | "rng">,
  rules: Rules,
): State => finalState({ ...base, moves: 0, score: 0, best: highestTier(base.cells) }, rules);

/** The first state of a level from its map; the solver calls it with provisional rules. */
export const startLevel = (def: LevelBase, rules: Rules, seed: number): State =>
  start(
    {
      mode: "level",
      level: def.id,
      size: def.size,
      cells: parseRows(def.rows, def.size),
      rng: seed >>> 0,
    },
    rules,
  );

/**
 * A new game. `options`: `{ mode: "level", level: 1..40 }` (spawns follow the level's fixed seed
 * passed as `seed`; the app uses `levelSeed(level)`), `{ mode: "endless", size?: 4 | 5 }` (default)
 * or `{ mode: "daily" }` (5x5 with seeded obstacles). Throws `RangeError` for any other options.
 */
export const newGame = (seed: number, options: Options = {}): State => {
  const mode = options.mode ?? "endless";
  const rng = seed >>> 0;
  if (mode === "level") {
    const def = levelDef(options.level as number);
    return startLevel(def, rulesFor({ mode, level: def.id }), rng);
  }
  if (mode === "daily") {
    const board = generateDailyBoard(rng);
    return start({ mode, level: 0, size: 5, cells: board.cells, rng: board.rng }, OPEN_RULES);
  }
  if (mode !== "endless") throw new RangeError(`unknown mode ${String(mode)}`);
  const size = sizeOption(options.size);
  const empty = new Array<number>(size * size).fill(EMPTY);
  const first = spawnTile(empty, rng, OPEN_RULES.spawnTiers);
  const second = spawnTile(first.cells, first.rng, OPEN_RULES.spawnTiers);
  return start({ mode, level: 0, size, cells: second.cells, rng: second.rng }, OPEN_RULES);
};

export const isOver = (state: State): boolean => state.status !== "playing";

export const legalMoves = (state: State): readonly Move[] =>
  isOver(state)
    ? []
    : DIRECTIONS.filter((direction) => canSlide(state.cells, state.size, direction));

export const scoreOf = (state: State): number => state.score;
export const bestOf = (state: State): number => state.best;

/** `applyMove` with explicit rules; the solver tunes levels through this. */
export const stepWith = (state: State, move: Move, rules: Rules): StepResult<State, TrailEvent> => {
  if (isOver(state) || !Number.isInteger(move) || move < 0 || move > 3) {
    throw new IllegalMoveError();
  }
  const slid = slide(state.cells, state.size, move);
  if (slid.cells.every((cell, i) => cell === state.cells[i])) throw new IllegalMoveError();
  const done = finishMove(slid, state.size, ICE_POINTS, LOCK_POINTS);
  const events: TrailEvent[] = [...slid.events, ...done.events];
  let cells = done.cells;
  let rng = state.rng;
  const moves = state.moves + 1;
  const score = state.score + done.points;
  const best = Math.max(state.best, highestTier(cells));
  const probe = { ...state, cells, moves, score, best };
  const won = statusOf(probe, rules).status === "won";
  if (!won && rules.spawnEvery > 0 && moves % rules.spawnEvery === 0) {
    const spawned = spawnTile(cells, rng, rules.spawnTiers);
    cells = spawned.cells;
    rng = spawned.rng;
    if (spawned.spawned) events.push({ type: "spawn", ...spawned.spawned });
  }
  const next = finalState(
    { ...probe, cells, rng, best: Math.max(best, highestTier(cells)) },
    rules,
  );
  if (next.status === "won") events.push({ type: "won", stars: next.stars });
  else if (next.status !== "playing") events.push({ type: "lost", reason: next.status });
  return { state: next, events };
};

export const applyMove = (state: State, move: Move): StepResult<State, TrailEvent> =>
  stepWith(state, move, rulesFor(state));
