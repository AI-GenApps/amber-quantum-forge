import { JUMP_HEIGHT, JUMP_SHAPE, JUMP_STEPS, RECOVER_STEPS, SAFE_HEIGHT } from "./constants";
import type { Runner } from "./types";

/** Height after `elapsed` steps of a jump: 0 before and after, up to 70 pt in between. */
export const jumpHeight = (elapsed: number): number =>
  elapsed <= 0 || elapsed >= JUMP_STEPS
    ? 0
    : JUMP_HEIGHT * Math.sin((Math.PI * elapsed) / JUMP_STEPS) ** JUMP_SHAPE;

/** The first and last step of a jump at which the runner is high enough to be safe. */
const findWindow = (): { first: number; last: number } => {
  let first = -1;
  let last = -1;
  for (let step = 1; step < JUMP_STEPS; step += 1) {
    if (jumpHeight(step) < SAFE_HEIGHT) continue;
    if (first < 0) first = step;
    last = step;
  }
  return { first, last };
};
export const SAFE_WINDOW = findWindow();
/** The middle of the safe stretch of a jump: the best moment to have a hazard under the runner. */
export const SAFE_CENTRE = (SAFE_WINDOW.first + SAFE_WINDOW.last) / 2;

export const heightOf = (runner: Runner, tick: number): number =>
  runner.jumpAt === null ? 0 : jumpHeight(tick - runner.jumpAt);

export const isAirborne = (runner: Runner, tick: number): boolean =>
  runner.jumpAt !== null && tick - runner.jumpAt < JUMP_STEPS;

/** Alive, on the ground and past the 0.1 s recovery. */
export const canJump = (runner: Runner, tick: number): boolean =>
  runner.alive && (runner.jumpAt === null || tick - runner.jumpAt >= JUMP_STEPS + RECOVER_STEPS);
