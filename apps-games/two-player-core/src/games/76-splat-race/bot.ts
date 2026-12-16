import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { blockLanes, fullestBlock, nearestBlock, scanBlocks, sweepPoint } from "./plan";
import { boardVector } from "./rules";
import { BOARD_H, BOARD_W, MAX_SPEED, type Point, type SplatAction, type SplatView } from "./types";

export interface SplatLevel {
  /** Share of the roller's top speed the bot drives at. */
  readonly speed: number;
  /** Steps between two retargets at a block; 0 for a plain sweep. */
  readonly retargetEvery: number;
}

export const LEVELS: LevelTable<SplatLevel> = {
  1: { speed: 0.55, retargetEvery: 0 },
  2: { speed: 0.8, retargetEvery: 240 },
  3: { speed: 1, retargetEvery: 120 },
};

/** The easy bot wanders off for 1 to 2 s about every 8 s. */
export const DETOUR_EVERY = 480;
export const DETOUR_MIN = 60;
export const DETOUR_MAX = 120;
/** A waypoint counts as reached within one full step of the roller. */
const ARRIVED = MAX_SPEED * 1.01;
/** The stick is sent to three decimals, cut toward zero so it never exceeds the bot's speed. */
const PRECISION = 1000;

const round = (value: number): number => Math.trunc(value * PRECISION) / PRECISION;

/**
 * Bot class E: a scripted driver. It steers the roller toward a waypoint with the same
 * `{ type: "stick" }` input a finger gives, at no more than its level's share of top speed, and
 * sends a new stick only when the heading changes.
 *
 * - Easy: lawnmower sweep from its own end at 55% speed, with a random detour every 8 s.
 * - Medium: the same sweep at 80%; every 4 s it drives to the 6 by 6 block with the most cells
 *   that are not its colour and paints it in two lanes first.
 * - Hard: full speed, retargets every 2 s to the nearest block of at least 18 open cells (cells the
 *   rival painted in the last 5 s count extra), painting two lanes 3 cells apart so no stripe is
 *   left behind; falls back to the sweep only when no block is open.
 *
 * It keeps its plan in a closure, so each seat needs its own instance; the runner calls `reset`
 * at the start of every round.
 */
export const createSplatBot = (): Bot<SplatView, SplatAction | null> => {
  let queue: Point[] = [];
  let sweep = 0;
  let retargetAt = 0;
  let detourAt = DETOUR_EVERY;
  let detour: { readonly to: Point; readonly until: number } | null = null;

  const retarget = (view: SplatView, level: BotLevel, rng: Rng): void => {
    const blocks = scanBlocks(view);
    const block = level === 3 ? nearestBlock(view, blocks, rng) : fullestBlock(view, blocks, rng);
    queue = block === null ? [] : blockLanes(block, view.rollers[view.you]);
    retargetAt = view.tick + Math.round(LEVELS[level].retargetEvery * rng.float(0.85, 1.15));
  };

  const target = (view: SplatView, level: BotLevel, rng: Rng): Point => {
    const here = view.rollers[view.you];
    const setting = LEVELS[level];
    if (level === 1 && detour === null && view.tick >= detourAt) {
      detour = {
        to: { x: rng.float(0, BOARD_W), y: rng.float(0, BOARD_H) },
        until: view.tick + rng.range(DETOUR_MIN, DETOUR_MAX),
      };
      detourAt = view.tick + DETOUR_EVERY;
    }
    if (detour !== null) {
      if (view.tick < detour.until) return detour.to;
      detour = null;
    }
    if (
      setting.retargetEvery > 0 &&
      (view.tick >= retargetAt || (level === 3 && queue.length === 0))
    ) {
      retarget(view, level, rng);
    }
    for (let guard = 0; guard < 4; guard += 1) {
      const goal = queue[0] ?? sweepPoint(view.you, sweep);
      if (Math.hypot(goal.x - here.x, goal.y - here.y) > ARRIVED) return goal;
      if (queue.length > 0) queue = queue.slice(1);
      else sweep += 1;
    }
    return queue[0] ?? sweepPoint(view.you, sweep);
  };

  return {
    reset() {
      queue = [];
      sweep = 0;
      retargetAt = 0;
      detourAt = DETOUR_EVERY;
      detour = null;
    },
    pick(view, rng, level) {
      if (view.done) return null;
      const here = view.rollers[view.you];
      const goal = target(view, level, rng);
      const dx = goal.x - here.x;
      const dy = goal.y - here.y;
      const distance = Math.hypot(dx, dy);
      const power = distance === 0 ? 0 : Math.min(LEVELS[level].speed, distance / MAX_SPEED);
      const board = { x: (dx / (distance || 1)) * power, y: (dy / (distance || 1)) * power };
      // the stick is in the seat's frame; the board vector of seat 2 is its negation
      const stick = boardVector(view.you, board);
      const x = round(stick.x) + 0;
      const y = round(stick.y) + 0;
      if (x === round(view.stick.x) && y === round(view.stick.y)) return null;
      return { type: "stick", x, y };
    },
  };
};
