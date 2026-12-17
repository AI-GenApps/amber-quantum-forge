import type { Rng } from "@web-games/kit";
import type { BotLevel } from "../../bot/types";
import {
  CHARGE_TICKS,
  DUD_TICKS,
  FLIGHT_TICKS,
  LANE_LENGTH,
  RANGE_MIN,
  RANGE_SPAN,
  SPLASH_RADIUS,
} from "./constants";
import { projectDist } from "./soldiers";
import type { CastleView, Soldier } from "./types";

/** How the bot misses, per level: range error in lane units, share of shots at the wrong soldier. */
export interface CastleSkill {
  readonly rangeError: number;
  readonly wrongTarget: number;
  /** Look for a landing spot that catches more than one soldier. */
  readonly seeksPairs: boolean;
  /** Start the next charge while the cannon is still reloading. */
  readonly earlyCharge: boolean;
}

export const CASTLE_SKILL: Readonly<Record<BotLevel, CastleSkill>> = {
  1: { rangeError: 45, wrongTarget: 0.3, seeksPairs: false, earlyCharge: false },
  2: { rangeError: 25, wrongTarget: 0.12, seeksPairs: true, earlyCharge: false },
  3: { rangeError: 12, wrongTarget: 0.04, seeksPairs: true, earlyCharge: true },
};

/** The shortest offset a shot can have: one charge step, then the flight. */
const quickest = (reload: number): number => reload + 1 + FLIGHT_TICKS;

/** Whether the ball already in the air will smash this soldier (a heavy needs a second hit). */
const doomed = (view: CastleView, soldier: Soldier): boolean => {
  const ball = view.cannon.ball;
  if (ball === null || soldier.hp > 1) return false;
  return Math.abs(projectDist(soldier, view.tick, ball.eta) - ball.landing) <= SPLASH_RADIUS;
};

/** Soldiers that a shot started now can still reach and that are not already doomed, nearest to the wall first. */
export const reachable = (view: CastleView): readonly Soldier[] => {
  const offset = quickest(view.cannon.reload);
  return view.incoming
    .filter(
      (s) => projectDist(s, view.tick, offset) >= RANGE_MIN - SPLASH_RADIUS && !doomed(view, s),
    )
    .sort((a, b) => a.dist - b.dist);
};

/** The most dangerous soldier is the one nearest to the wall that a shot can still reach. */
export const mostDangerous = (view: CastleView): Soldier | null => reachable(view)[0] ?? null;

/** The charge steps worth considering: the dud (power 0) and every length from the dud limit to full. */
const holds = (): readonly number[] => [
  1,
  ...Array.from({ length: CHARGE_TICKS - DUD_TICKS + 1 }, (_, i) => DUD_TICKS + i),
];

const landingFor = (hold: number): number =>
  hold < DUD_TICKS ? RANGE_MIN : RANGE_MIN + RANGE_SPAN * Math.min(1, hold / CHARGE_TICKS);

/** A charge to hold, and where the ball is expected to land. */
export interface Plan {
  readonly hold: number;
  readonly landing: number;
  readonly target: number;
}

const bell = (rng: Rng): number => (rng.next() + rng.next() + rng.next()) / 1.5 - 1;

/**
 * Chooses how long to hold. Every soldier is walked forward with the core's own movement, so the
 * bot knows where each one will be when the ball lands. The chosen landing aims at the target
 * plus the level's range error; levels that look for pairs prefer the hold that splashes most.
 */
export const planShot = (view: CastleView, target: Soldier, skill: CastleSkill, rng: Rng): Plan => {
  const error = bell(rng) * skill.rangeError;
  const reload = view.cannon.reload;
  let best: Plan | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const hold of holds()) {
    const offset = reload + hold + FLIGHT_TICKS;
    const landing = landingFor(hold);
    const aimAt = projectDist(target, view.tick, offset) + error;
    const gap = Math.abs(landing - aimAt);
    let score = -gap;
    if (skill.seeksPairs && gap <= 15) {
      const caught = view.incoming.filter((s) => {
        const there = projectDist(s, view.tick, offset);
        return there > 0 && Math.abs(there - landing) <= SPLASH_RADIUS;
      }).length;
      score += caught * 100;
    }
    if (score > bestScore) {
      bestScore = score;
      best = { hold, landing, target: aimAt };
    }
  }
  return best ?? { hold: 1, landing: RANGE_MIN, target: LANE_LENGTH };
};
