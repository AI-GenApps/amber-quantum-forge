import { createHeuristicBot, type HeuristicLevel } from "../../bot/heuristic";
import type { Bot, LevelTable } from "../../bot/types";
import { CAR_TUNING } from "./constants";
import { aimFor } from "./plan";
import type { CarAction, RaceView, SteerAction } from "./types";

export { CAR_TUNING } from "./constants";

/** A steering choice: a turn off the ideal heading and a share of the throttle. */
interface Choice {
  readonly off: number;
  readonly share: number;
}

const OFFSETS = [-0.24, -0.12, 0, 0.12, 0.24] as const;
const SHARES = [1, 0.7] as const;
const CHOICES: readonly Choice[] = OFFSETS.flatMap((off) =>
  SHARES.map((share) => ({ off, share })),
);

const NOISE: LevelTable<HeuristicLevel> = {
  1: { noise: CAR_TUNING[1].noise, random: 0 },
  2: { noise: CAR_TUNING[2].noise, random: 0 },
  3: { noise: CAR_TUNING[3].noise, random: 0 },
};

/** The stick action that heads along `heading` (screen angle in the seat's frame, y down). */
export const steerAlong = (heading: number, throttle: number): SteerAction => ({
  type: "steer",
  x: Math.cos(heading) * throttle,
  y: 0 - Math.sin(heading) * throttle,
});

/**
 * Bot class M, a waypoint follower. Each step it works out where the racing line is a short way
 * ahead (see `plan.ts`), scores a handful of stick headings and throttles around that, and sends
 * the best as an ordinary `steer`; the level sets the throttle cap, the look-ahead, how it eases
 * for bends, its steering noise and whether it takes the inside line and bumps a car alongside.
 * It reads only its own view and acts only through `steer`.
 */
export const createCarBot = (): Bot<RaceView, CarAction | null> => {
  let level: 1 | 2 | 3 = 2;
  let ideal = { heading: 0, throttle: 0 };
  const scorer = createHeuristicBot<RaceView, Choice>(
    {
      candidates: () => CHOICES,
      score: (_view, c) => 0 - Math.abs(c.off) * 3 + c.share * 0.4,
    },
    NOISE,
  );
  return {
    pick(view, rng, picked) {
      if (view.result !== null) return null;
      level = picked;
      ideal = aimFor(view, CAR_TUNING[level]);
      const choice = scorer.pick(view, rng, level);
      return steerAlong(ideal.heading + choice.off, ideal.throttle * choice.share);
    },
  };
};
