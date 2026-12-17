import type { Rng } from "@web-games/kit";
import { createReactorBot, type ReactionLevel } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { bit, freeLanes, LANES } from "./rows";
import type { RoadView, RowView, SteerAction } from "./types";

/** Reaction time after a new cue (0.45 s, 0.25 s, the 8-step floor); the reactor never goes below 8. */
export const REACTION: LevelTable<ReactionLevel> = {
  1: { meanTicks: 27, spreadTicks: 6, lapse: 0 },
  2: { meanTicks: 15, spreadTicks: 4, lapse: 0 },
  3: { meanTicks: 8, spreadTicks: 0, lapse: 0 },
};

/** How far ahead each level sees a row, in steps (0.6 s, 1.0 s, 1.5 s). */
export const VISION: LevelTable<number> = { 1: 36, 2: 60, 3: 90 };

/** Chance of heading for a blocked lane. */
export const ERROR_RATE: LevelTable<number> = { 1: 0.12, 2: 0.04, 3: 0.01 };

const blockedLanes = (mask: number): number[] =>
  Array.from({ length: LANES }, (_, lane) => lane).filter((lane) => (mask & bit(lane)) !== 0);

const pickOne = (lanes: readonly number[], rng: Rng): number => lanes[rng.int(lanes.length)] ?? 1;

/** The free lane nearest the car; hard looks one row further and avoids a forced double change. */
const nearestFree = (view: RoadView, row: RowView, after: RowView | undefined): number => {
  let best = view.lane;
  let bestCost = Number.POSITIVE_INFINITY;
  for (const lane of freeLanes(row.mask)) {
    let cost = Math.abs(lane - view.lane);
    if (after !== undefined) {
      const reach = Math.min(...freeLanes(after.mask).map((next) => Math.abs(next - lane)));
      if (reach > 1) cost += 10;
      else cost += reach * 0.1;
    }
    if (cost < bestCost) {
      best = lane;
      bestCost = cost;
    }
  }
  return best;
};

/** Where the bot wants to be when `row` arrives. */
export const chooseLane = (view: RoadView, rng: Rng, level: BotLevel): number => {
  const [row, next] = view.rows;
  if (row === undefined) return view.lane;
  if (rng.chance(ERROR_RATE[level])) return pickOne(blockedLanes(row.mask), rng);
  if (level === 1) return pickOne(freeLanes(row.mask), rng);
  const second = level === 3 && next !== undefined && next.ticks <= VISION[3] ? next : undefined;
  return nearestFree(view, row, second);
};

/**
 * Bot class E: a scripted reactor. A new row within its sight is the cue; after its reaction time
 * it moves one lane toward the lane it picked for that row. It steers through the same `steer`
 * action a player uses and never during a change in progress.
 */
export const createRoadBot = (): Bot<RoadView, SteerAction | null> => {
  let level: BotLevel = 2;
  let planned: { rowId: number; lane: number } | null = null;
  let lastTick = 0;
  const inner = createReactorBot<RoadView, SteerAction | null>({
    levels: REACTION,
    tick: (view) => view.tick,
    cue(view) {
      const row = view.rows[0];
      if (view.crashed || view.moving || view.result !== null) return null;
      if (row === undefined || row.ticks > VISION[level]) return null;
      return `${row.id}:${view.lane}`;
    },
    respond(view, rng) {
      const row = view.rows[0];
      if (row === undefined) return null;
      if (planned?.rowId !== row.id)
        planned = { rowId: row.id, lane: chooseLane(view, rng, level) };
      if (planned.lane === view.lane) return null;
      return { type: "steer", dir: planned.lane > view.lane ? 1 : -1 };
    },
  });
  const reset = (): void => {
    inner.reset?.();
    planned = null;
    lastTick = 0;
  };
  return {
    reset,
    pick(view, rng, nextLevel) {
      // time ran backwards: a new round began without a reset
      if (view.tick < lastTick) reset();
      lastTick = view.tick;
      level = nextLevel;
      return inner.pick(view, rng, nextLevel);
    },
  };
};
