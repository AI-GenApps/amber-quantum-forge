import type { Rng } from "@web-games/kit";
import { createReactorBot, type ReactionLevel } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { LANE_W, PASSED_AHEAD } from "./constants";
import { PLAN_LEVELS, planRow } from "./plan";
import type { FishView, RowView, SteerAction } from "./types";

/** Reaction after a row becomes readable: 0.35 s, 0.2 s and the 8-step floor (0.1 s is below it). */
export const REACTION: LevelTable<ReactionLevel> = {
  1: { meanTicks: 21, spreadTicks: 4, lapse: 0 },
  2: { meanTicks: 12, spreadTicks: 3, lapse: 0 },
  3: { meanTicks: 8, spreadTicks: 0, lapse: 0 },
};

/** The rows the bot can read now: the nearest unpassed ones, as many as its level reads. */
export const readableRows = (view: FishView, level: BotLevel): RowView[] =>
  view.rows.filter((row) => row.ahead >= PASSED_AHEAD).slice(0, PLAN_LEVELS[level].readable);

/**
 * Bot class E: a scripted reactor. The cue is the farthest row it can read; after its reaction
 * time it plans the x to pass every readable row it has no plan for. The plan for the nearest row
 * is then sent as an ordinary `steer`, the moment the row before it is behind the fish. The easy
 * bot drifts toward the middle of the lane while the next row has no plan.
 */
export const createFishBot = (): Bot<FishView, SteerAction | null> => {
  const plans = new Map<number, number>();
  let lastTick = 0;
  let level: BotLevel = 2;

  const respond = (view: FishView, rng: Rng): null => {
    const rows = readableRows(view, level);
    let anchor = view.x;
    rows.forEach((row, index) => {
      if (!plans.has(row.id)) plans.set(row.id, planRow(rows, index, anchor, level, rng));
      anchor = plans.get(row.id) ?? anchor;
    });
    return null;
  };

  const inner = createReactorBot<FishView, null>({
    levels: REACTION,
    tick: (view) => view.tick,
    cue(view) {
      if (!view.alive || view.result !== null) return null;
      const rows = readableRows(view, level);
      const last = rows[rows.length - 1];
      return last === undefined ? null : String(last.id);
    },
    respond,
  });

  const reset = (): void => {
    inner.reset?.();
    plans.clear();
    lastTick = 0;
  };

  return {
    reset,
    pick(view, rng, nextLevel) {
      // time ran backwards: a new round began without a reset
      if (view.tick < lastTick) reset();
      lastTick = view.tick;
      level = nextLevel;
      inner.pick(view, rng, nextLevel);
      if (!view.alive || view.result !== null) return null;
      const near = readableRows(view, nextLevel)[0];
      if (near === undefined) return null;
      const drift = nextLevel === 1 ? LANE_W / 2 : undefined;
      const want = plans.get(near.id) ?? drift;
      if (want === undefined || want === view.target) return null;
      return { type: "steer", x: want };
    },
  };
};
