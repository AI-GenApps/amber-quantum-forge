import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { type AimInput, clamp } from "../../kits/aim/aim";
import { type AimError, bestShot, blurAim, shotCandidates } from "../../kits/aim/bot";
import {
  ANGLE_MAX,
  ANGLE_MIN,
  ANGLE_PERIOD,
  POWER_MAX,
  POWER_MIN,
  POWER_PERIOD,
} from "./constants";
import { summariseShot } from "./flight";
import type { CannonAction, CannonView, ShotFrame } from "./types";

/** Tap timing error per level: about 7 degrees and 12%, 3.5 and 6%, 1.5 and 3%. */
export const CANNON_AIM_ERROR: LevelTable<AimError> = {
  1: { angleDeg: 7, power: 0.12 },
  2: { angleDeg: 3.5, power: 0.06 },
  3: { angleDeg: 1.5, power: 0.03 },
};

/**
 * The kit's blur draws a bell-shaped error that reaches the table value only at its very edge. The
 * table above states the typical error, so the draw is widened by this factor (a standard deviation
 * of about 0.8 of the table value). Measured per-shot hit rates: about 15%, 33% and 59%.
 */
export const ERROR_SPREAD = 2.5;

const widen = (table: LevelTable<AimError>): LevelTable<AimError> => ({
  1: { angleDeg: table[1].angleDeg * ERROR_SPREAD, power: table[1].power * ERROR_SPREAD },
  2: { angleDeg: table[2].angleDeg * ERROR_SPREAD, power: table[2].power * ERROR_SPREAD },
  3: { angleDeg: table[3].angleDeg * ERROR_SPREAD, power: table[3].power * ERROR_SPREAD },
});

/** Seconds the bot thinks before its first tap: 0.6, 0.4, 0.3. */
export const CANNON_THINK_TICKS: LevelTable<number> = { 1: 36, 2: 24, 3: 18 };

/** Level 1 picks a random shot among this many best ones, this often. */
const EASY_TOP = 10;
const EASY_RANDOM_CHANCE = 0.25;
/** Level 3 moves its target by this share of its last miss, at most this many units. */
const CORRECTION_SHARE = 0.5;
const CORRECTION_MAX = 8;

const COARSE = {
  minAngle: ANGLE_MIN,
  maxAngle: ANGLE_MAX,
  angleSteps: 27,
  minPower: POWER_MIN,
  maxPower: POWER_MAX,
  powerSteps: 21,
};

const REFINE_ANGLE = (1.5 * Math.PI) / 180;
const REFINE_POWER = 0.03;

export interface ShotPlan {
  /** The shot the bot wants to fire. */
  readonly aim: AimInput;
  /** Where the bot's flight simulation says it lands (x, in the shooter's frame). */
  readonly predictedX: number;
  /** Closest approach to the target. */
  readonly closest: number;
}

/**
 * Chooses a shot by flying candidates through the core's own flight step and keeping the one that
 * passes closest to the target. A coarse grid first, then a fine grid around the best.
 */
export const planShot = (
  frame: ShotFrame,
  target: { readonly x: number; readonly y: number },
  level: BotLevel,
  rng: Rng,
): ShotPlan => {
  const miss = (aim: AimInput): number => -summariseShot(frame, aim, target).closest;
  const scored = shotCandidates(COARSE).map((aim) => ({ aim, score: miss(aim) }));
  const ranked = [...scored].sort((a, b) => b.score - a.score);
  let chosen = (ranked[0] as { aim: AimInput }).aim;
  if (level === 1 && rng.chance(EASY_RANDOM_CHANCE)) {
    chosen = rng.pick(ranked.slice(0, EASY_TOP)).aim;
  } else {
    const fine = shotCandidates({
      minAngle: chosen.angle - REFINE_ANGLE,
      maxAngle: chosen.angle + REFINE_ANGLE,
      angleSteps: 7,
      minPower: Math.max(POWER_MIN, chosen.power - REFINE_POWER),
      maxPower: Math.min(POWER_MAX, chosen.power + REFINE_POWER),
      powerSteps: 7,
    });
    chosen = bestShot(fine, miss).aim;
  }
  const result = summariseShot(frame, chosen, target);
  return { aim: chosen, predictedX: result.landing.x, closest: result.closest };
};

/** How far level 3 shifts its target after a miss: part of the gap between planned and actual landing. */
export const missCorrection = (predictedX: number, landedX: number): number =>
  clamp(CORRECTION_SHARE * (predictedX - landedX), -CORRECTION_MAX, CORRECTION_MAX);

/** Where on its bar (0 to 1) the marker must be for a value; the bot taps there. */
export const markerFor = (value: number, min: number, max: number): number =>
  clamp((value - min) / (max - min), 0, 1);

interface Plan {
  readonly shotNo: number;
  readonly angleMarker: number;
  readonly powerMarker: number;
  readonly predictedX: number;
}

/**
 * Heuristic bot (class M). It plans a shot with the core's flight, blurs it by its tap error, then
 * waits for each bar's marker to reach the wanted spot and answers `stop`, exactly like a finger.
 * Level 3 also shifts its target by part of its last miss. Make one per seat: it remembers its plan.
 */
export const createCannonBot = (
  error: LevelTable<AimError> = CANNON_AIM_ERROR,
): Bot<CannonView, CannonAction | null> => {
  const spread = widen(error);
  let plan: Plan | null = null;
  let pendingX: number | null = null;

  const makePlan = (view: CannonView, rng: Rng, level: BotLevel): Plan => {
    let shift = 0;
    const own = view.lastOwn;
    if (level === 3 && pendingX !== null && own !== null && own.end === "ground") {
      shift = missCorrection(pendingX, own.landing.x);
    }
    const frame: ShotFrame = { ridge: view.ridge, wind: view.wind };
    const wanted = planShot(frame, { x: view.rival.x + shift, y: view.rival.y }, level, rng);
    const blurred = blurAim(wanted.aim, level, rng, spread);
    pendingX = wanted.predictedX;
    return {
      shotNo: view.shotNo,
      angleMarker: markerFor(blurred.angle, ANGLE_MIN, ANGLE_MAX),
      powerMarker: markerFor(blurred.power, POWER_MIN, POWER_MAX),
      predictedX: wanted.predictedX,
    };
  };

  return {
    pick(view, rng, level) {
      if (!view.yourTurn || (view.stage !== "angle" && view.stage !== "power")) return null;
      if (plan === null || plan.shotNo !== view.shotNo) plan = makePlan(view, rng, level);
      if (view.marker === null) return null;
      if (view.stage === "angle") {
        if (view.stageAge < CANNON_THINK_TICKS[level]) return null;
        return Math.abs(view.marker - plan.angleMarker) <= 1 / ANGLE_PERIOD
          ? { type: "stop" }
          : null;
      }
      return Math.abs(view.marker - plan.powerMarker) <= 1 / POWER_PERIOD ? { type: "stop" } : null;
    },
    reset() {
      plan = null;
      pendingX = null;
    },
  };
};

export const cannonBot = createCannonBot();
