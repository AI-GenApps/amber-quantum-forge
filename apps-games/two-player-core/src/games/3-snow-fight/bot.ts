import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { type AimInput, clamp } from "../../kits/aim/aim";
import { type AimError, bestShot, blurAim, shotCandidates } from "../../kits/aim/bot";
import { ANGLE_MAX, ANGLE_MIN, DAMAGE_HIT, DAMAGE_SPLASH, RIVAL_X } from "./constants";
import { aimToPull, simulateThrow, splashDamage } from "./flight";
import type { Frame, Pull, SnowAction, SnowView } from "./types";

/** Throw error per level: about 6 degrees and 12%, 3 and 6%, 1.2 and 2.5%. */
export const SNOW_AIM_ERROR: LevelTable<AimError> = {
  1: { angleDeg: 6, power: 0.12 },
  2: { angleDeg: 3, power: 0.06 },
  3: { angleDeg: 1.2, power: 0.025 },
};

/**
 * The kit's blur draws a bell-shaped error whose standard deviation is a third of the table value,
 * and a ball only has to cross the 4.5 unit hit circle. The table above states the typical error
 * the design asks for, so the draw is widened by this factor. Measured direct-hit rates per throw:
 * about 24%, 37% and 69% at levels 1, 2 and 3.
 */
export const ERROR_SPREAD = 6;

const widen = (table: LevelTable<AimError>): LevelTable<AimError> => ({
  1: { angleDeg: table[1].angleDeg * ERROR_SPREAD, power: table[1].power * ERROR_SPREAD },
  2: { angleDeg: table[2].angleDeg * ERROR_SPREAD, power: table[2].power * ERROR_SPREAD },
  3: { angleDeg: table[3].angleDeg * ERROR_SPREAD, power: table[3].power * ERROR_SPREAD },
});

/** Steps the bot thinks before it pulls: 1.2 s, 0.8 s, 0.5 s. */
export const SNOW_THINK_TICKS: LevelTable<number> = { 1: 72, 2: 48, 3: 30 };

/** Level 1 picks a random throw among this many best ones, this often. */
const EASY_TOP = 10;
const EASY_RANDOM_CHANCE = 0.25;
/** Level 3 shifts its target by this share of its last miss, at most this many units. */
const CORRECTION_SHARE = 0.5;
const CORRECTION_MAX = 8;

const COARSE = {
  minAngle: ANGLE_MIN,
  maxAngle: ANGLE_MAX,
  angleSteps: 29,
  minPower: 0.25,
  maxPower: 1,
  powerSteps: 19,
};
const REFINE_ANGLE = (2.5 * Math.PI) / 180;
const REFINE_POWER = 0.05;

/** Worth of a throw: expected damage to the rival minus damage to the thrower, then closeness to the target. */
export const throwValue = (frame: Frame, aim: AimInput): number => {
  const result = simulateThrow(frame, aim, false);
  let damage = 0;
  if (result.end === "hit") damage = DAMAGE_HIT;
  else if (result.end === "ground") {
    const splash = splashDamage(frame, result.landing);
    damage = (splash.rival ? DAMAGE_SPLASH : 0) - (splash.own ? DAMAGE_SPLASH : 0);
  }
  return damage * 1000 - result.closest;
};

export interface ThrowPlan {
  /** The throw the bot wants, before its error. */
  readonly aim: AimInput;
  /** Where the bot's flight says it lands (x). */
  readonly predictedX: number;
}

interface Analysis {
  /** The ten best throws of the coarse grid, best first. */
  readonly top: readonly AimInput[];
  /** The best throw after refining around the coarse best. */
  readonly best: AimInput;
}

/** Flies the coarse grid, then a fine grid around the best throw. A pure function of the frame. */
const analyse = (frame: Frame): Analysis => {
  const value = (aim: AimInput): number => throwValue(frame, aim);
  const ranked = shotCandidates(COARSE)
    .map((aim) => ({ aim, score: value(aim) }))
    .sort((a, b) => b.score - a.score);
  const coarse = (ranked[0] as { aim: AimInput }).aim;
  const best = bestShot(
    shotCandidates({
      minAngle: coarse.angle - REFINE_ANGLE,
      maxAngle: coarse.angle + REFINE_ANGLE,
      angleSteps: 11,
      minPower: Math.max(COARSE.minPower, coarse.power - REFINE_POWER),
      maxPower: Math.min(1, coarse.power + REFINE_POWER),
      powerSteps: 11,
    }),
    value,
  ).aim;
  return { top: ranked.slice(0, EASY_TOP).map((entry) => entry.aim), best };
};

/** A round keeps the same arena for every throw, so each frame is analysed once and remembered. */
const analyses = new Map<string, Analysis>();
const MAX_REMEMBERED = 64;

const analysisOf = (frame: Frame): Analysis => {
  const key = [frame.mound.center, frame.mound.height, frame.ownY, frame.rivalY, frame.rivalX].join(
    "|",
  );
  const known = analyses.get(key);
  if (known !== undefined) return known;
  if (analyses.size >= MAX_REMEMBERED) analyses.clear();
  const fresh = analyse(frame);
  analyses.set(key, fresh);
  return fresh;
};

/**
 * Chooses a throw by flying candidates through the core's own flight and keeping the one worth
 * most: a coarse grid first, then a fine grid around the best. Level 1 sometimes picks another
 * of its ten best instead.
 */
export const planThrow = (frame: Frame, level: BotLevel, rng: Rng): ThrowPlan => {
  const analysis = analysisOf(frame);
  const chosen =
    level === 1 && rng.chance(EASY_RANDOM_CHANCE) ? rng.pick(analysis.top) : analysis.best;
  return { aim: chosen, predictedX: simulateThrow(frame, chosen, false).landing.x };
};

/** How far level 3 shifts its target after a miss: part of the gap between planned and actual landing. */
export const missCorrection = (predictedX: number, landedX: number): number =>
  clamp(CORRECTION_SHARE * (predictedX - landedX), -CORRECTION_MAX, CORRECTION_MAX);

interface Plan {
  readonly key: number;
  readonly pull: Pull;
}

/**
 * Heuristic bot (class M). It plans a throw with the core's flight, blurs it by its error, thinks,
 * then sends `aim` with the pull and `release`, the two inputs a finger sends. Level 3 also shifts
 * its target by part of its last miss. Make one per seat: it remembers its plan.
 */
export const createSnowBot = (
  error: LevelTable<AimError> = SNOW_AIM_ERROR,
): Bot<SnowView, SnowAction | null> => {
  const spread = widen(error);
  let plan: Plan | null = null;
  let pendingX: number | null = null;

  const makePlan = (view: SnowView, rng: Rng, level: BotLevel): Plan => {
    let shift = 0;
    const own = view.lastOwn;
    if (level === 3 && pendingX !== null && own !== null && own.end === "ground") {
      shift = missCorrection(pendingX, own.landing.x);
    }
    const aimed = planThrow({ ...view.frame, rivalX: RIVAL_X + shift }, level, rng);
    pendingX = aimed.predictedX;
    return { key: view.throwNo, pull: aimToPull(blurAim(aimed.aim, level, rng, spread)) };
  };

  return {
    pick(view, rng, level) {
      if (!view.yourTurn || view.stage !== "aim") return null;
      if (plan === null || plan.key !== view.throwNo) plan = makePlan(view, rng, level);
      if (view.stageAge < SNOW_THINK_TICKS[level]) return null;
      const held = view.pull;
      if (held !== null && held.dx === plan.pull.dx && held.dy === plan.pull.dy) {
        return { type: "release" };
      }
      return { type: "aim", dx: plan.pull.dx, dy: plan.pull.dy };
    },
    reset() {
      plan = null;
      pendingX = null;
    },
  };
};

export const snowBot = createSnowBot();
