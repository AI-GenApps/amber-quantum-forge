import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { HALF_RANGE } from "./rules";
import type { DropAction, HopView } from "./types";

/** Standard deviation of the release error in pt (the aim is the tower centre). */
export const RELEASE_SD: LevelTable<number> = { 1: 22, 2: 11, 3: 5 };
/** Chance of skipping a pass of the block. */
export const LAPSE: LevelTable<number> = { 1: 0.08, 2: 0.03, 3: 0 };
/** Reaction floor: the release is never better than 0.75 of one step of travel (8 steps of lag). */
const STEP_FLOOR = 0.75;

/** A bell-shaped number around 0 with spread 1 (Box-Muller, from the bot's own rng). */
export const gauss = (rng: Rng): number =>
  Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(2 * Math.PI * rng.next());

interface Plan {
  readonly key: string;
  /** Where the bot lets go of the block; null when it skips this pass. */
  readonly aim: number | null;
}

/**
 * Bot class E: a scripted tapper with a predictive release. Once per pass of the block it picks a
 * release point (the tower centre plus a level-dependent error) and taps the step the block
 * reaches it. It reads only its own pad, taps through the same `drop` a player uses and waits
 * out the hop beat and the stun.
 */
export const createHopBot = (): Bot<HopView, DropAction | null> => {
  let plan: Plan | null = null;
  const makePlan = (view: HopView, rng: Rng, level: BotLevel): Plan => {
    const me = view.pads[view.you];
    const key = `${me.bounces}:${me.drops}`;
    if (rng.chance(LAPSE[level])) return { key, aim: null };
    const stepSize = (me.speed / 60) * STEP_FLOOR;
    const aim = me.topX + gauss(rng) * Math.max(RELEASE_SD[level], stepSize);
    const clamped = Math.max(-HALF_RANGE, Math.min(HALF_RANGE, aim));
    // a release point the block has already passed belongs to the next pass
    return { key, aim: me.dir * (clamped - me.x) > 0 ? clamped : null };
  };
  return {
    reset() {
      plan = null;
    },
    pick(view, rng, level) {
      const me = view.pads[view.you];
      if (view.result !== null || !me.ready) return null;
      if (plan === null || plan.key !== `${me.bounces}:${me.drops}`) {
        plan = makePlan(view, rng, level);
      }
      if (plan.aim === null) return null;
      // let go on the step that lands nearest the release point
      if (me.dir * (plan.aim - me.x) > me.speed / 120) return null;
      return { type: "drop" };
    },
  };
};
