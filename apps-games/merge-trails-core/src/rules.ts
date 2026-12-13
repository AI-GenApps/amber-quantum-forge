import { canSlide } from "./board";
import { levelDef } from "./levels";
import {
  DIRECTIONS,
  type Goal,
  ICE,
  MAX_TIER,
  MOVE_CAP,
  type Rules,
  type State,
  type Status,
} from "./types";

/** Endless and daily: no goal, a tile after every move, stops at the move cap. */
export const OPEN_RULES: Rules = {
  goal: null,
  moveLimit: MOVE_CAP,
  spawnEvery: 1,
  spawnTiers: [1, 1, 1, 2],
  stars: null,
};

/** The rules that apply to a state: a level's own numbers or the open rules. */
export const rulesFor = (state: Pick<State, "mode" | "level">): Rules => {
  if (state.mode !== "level") return OPEN_RULES;
  const def = levelDef(state.level);
  return {
    goal: def.goal,
    moveLimit: def.moveLimit,
    spawnEvery: def.spawnEvery,
    spawnTiers: def.spawnTiers,
    stars: def.stars,
  };
};

export const iceLeft = (cells: readonly number[]): number =>
  cells.reduce<number>((count, cell) => count + (cell === ICE ? 1 : 0), 0);

export const highestTier = (cells: readonly number[]): number =>
  cells.reduce<number>(
    (best, cell) => (cell >= 1 && cell <= MAX_TIER && cell > best ? cell : best),
    0,
  );

export const goalMet = (
  goal: Goal | null,
  state: Pick<State, "cells" | "best" | "score">,
): boolean => {
  if (!goal) return false;
  if (goal.kind === "tier") return state.best >= goal.tier;
  if (goal.kind === "score") return state.score >= goal.score;
  return iceLeft(state.cells) === 0;
};

/** 3, 2 or 1 star for a win after `moves` moves. */
export const starsFor = (moves: number, stars: Rules["stars"]): number => {
  if (!stars) return 0;
  if (moves <= stars[0]) return 3;
  return moves <= stars[1] ? 2 : 1;
};

export const hasLegalMove = (cells: readonly number[], size: number): boolean =>
  DIRECTIONS.some((direction) => canSlide(cells, size, direction));

/** The status of a state once its board, score and move count are final for this move. */
export const statusOf = (
  state: Omit<State, "status" | "stars">,
  rules: Rules,
): Pick<State, "status" | "stars"> => {
  if (goalMet(rules.goal, state)) {
    return { status: "won", stars: starsFor(state.moves, rules.stars) };
  }
  let status: Status = "playing";
  if (state.moves >= rules.moveLimit) status = "outOfMoves";
  else if (!hasLegalMove(state.cells, state.size)) status = "stuck";
  return { status, stars: 0 };
};
