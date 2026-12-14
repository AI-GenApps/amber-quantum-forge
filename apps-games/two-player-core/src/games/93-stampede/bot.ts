import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { SAFE_CENTRE } from "./jump";
import type { StampedeAction, StampedeView } from "./types";

export interface StampedeBotLevel {
  /** Steps after first seeing a hazard before it will act on it. */
  readonly reaction: number;
  /** The jump lands within this many steps either side of the best moment (a bell-shaped spread). */
  readonly error: number;
  /** Chance it jumps well early or late (0.3 s off). */
  readonly mistimed: number;
  /** Chance it never reacts to a hazard at all. */
  readonly lapse: number;
}

/** Easy 0.45 s and +/- 0.15 s; medium 0.25 s and +/- 0.08 s; hard the 8-step floor and +/- 0.03 s. */
export const STAMPEDE_BOT_LEVELS: LevelTable<StampedeBotLevel> = {
  1: { reaction: 27, error: 9, mistimed: 0.1, lapse: 0.05 },
  2: { reaction: 15, error: 5, mistimed: 0.03, lapse: 0 },
  3: { reaction: 8, error: 2, mistimed: 0.005, lapse: 0 },
};

/** A mistimed jump is this many steps early or late, at least. */
export const MISTIME_MIN = 9;
export const MISTIME_MAX = 24;

/** The planned step for each hazard it has seen; `null` once handled or ignored. */
type Plans = Map<number, number | null>;

/** A bell-shaped error in steps: the sum of two uniform draws, within plus and minus `bound`. */
const bell = (rng: Rng, bound: number): number => (rng.next() + rng.next() - 1) * bound;

const planFor = (
  view: StampedeView,
  hazard: StampedeView["hazards"][number],
  level: StampedeBotLevel,
  rng: Rng,
): number | null => {
  if (rng.chance(level.lapse)) return null;
  const best = view.tick + hazard.eta - SAFE_CENTRE;
  let target = best + bell(rng, level.error);
  if (rng.chance(level.mistimed)) {
    const away = rng.range(MISTIME_MIN, MISTIME_MAX);
    target += rng.chance(0.5) ? away : -away;
  }
  return Math.round(Math.max(target, view.tick + level.reaction));
};

/**
 * Bot class E: a scripted jumper. Each hazard it can see gets one plan, made the first time it is
 * seen: jump so that the hazard is under the runner in the middle of the safe stretch of the jump,
 * give or take a level-dependent error, and never sooner than its reaction time. It reads only its
 * view and jumps through the same `jump` action a tap makes, and only when the runner may jump.
 * Make one per seat; the runner calls `reset` at the start of every round.
 */
export const createStampedeBot = (
  levels: LevelTable<StampedeBotLevel> = STAMPEDE_BOT_LEVELS,
): Bot<StampedeView, StampedeAction | null> => {
  const plans: Plans = new Map();
  return {
    reset() {
      plans.clear();
    },
    pick(view: StampedeView, rng: Rng, level: BotLevel): StampedeAction | null {
      if (view.winner !== null) return null;
      const setting = levels[level];
      const live = new Set(view.hazards.map((hazard) => hazard.id));
      for (const id of [...plans.keys()]) if (!live.has(id)) plans.delete(id);
      for (const hazard of view.hazards) {
        if (!plans.has(hazard.id)) plans.set(hazard.id, planFor(view, hazard, setting, rng));
      }
      if (!view.runners[view.you].canJump) return null;
      let due: number | null = null;
      for (const [id, at] of plans) {
        if (at === null || at > view.tick) continue;
        if (due === null || at < (plans.get(due) ?? Infinity)) due = id;
      }
      if (due === null) return null;
      plans.set(due, null);
      return { type: "jump" };
    },
  };
};
