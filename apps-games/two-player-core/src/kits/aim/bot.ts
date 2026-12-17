import type { Rng } from "@web-games/kit";
import type { LevelTable } from "../../bot/types";
import { type AimInput, clampAim, degToRad } from "./aim";

/** How far off a bot's aim is, per level: it picks the best shot, then misses by this much. */
export interface AimError {
  /** Standard-deviation-like spread of the angle error, degrees. */
  readonly angleDeg: number;
  /** Spread of the power error, as a fraction of full power. */
  readonly power: number;
}

export const DEFAULT_AIM_ERROR: LevelTable<AimError> = {
  1: { angleDeg: 7, power: 0.14 },
  2: { angleDeg: 3, power: 0.06 },
  3: { angleDeg: 0.6, power: 0.012 },
};

/** A bell-shaped number in -1..1, from three uniform draws. */
const bell = (rng: Rng): number => (rng.next() + rng.next() + rng.next()) / 1.5 - 1;

/** Blurs a planned shot by the level's error. Always goes through `clampAim`, so it stays legal. */
export const blurAim = (
  aim: AimInput,
  level: 1 | 2 | 3,
  rng: Rng,
  table: LevelTable<AimError> = DEFAULT_AIM_ERROR,
): AimInput => {
  const error = table[level];
  return clampAim({
    angle: aim.angle + bell(rng) * degToRad(error.angleDeg),
    power: aim.power + bell(rng) * error.power,
  });
};

export interface ShotGrid {
  readonly minAngle: number;
  readonly maxAngle: number;
  readonly angleSteps: number;
  readonly minPower: number;
  readonly maxPower: number;
  readonly powerSteps: number;
}

/** Every shot on a regular grid of angles and powers. A bot scores these and keeps the best. */
export const shotCandidates = (grid: ShotGrid): readonly AimInput[] => {
  if (grid.angleSteps < 1 || grid.powerSteps < 1) {
    throw new Error("shotCandidates: need at least one angle step and one power step");
  }
  const at = (min: number, max: number, steps: number, i: number): number =>
    steps === 1 ? (min + max) / 2 : min + ((max - min) * i) / (steps - 1);
  const out: AimInput[] = [];
  for (let a = 0; a < grid.angleSteps; a += 1) {
    for (let p = 0; p < grid.powerSteps; p += 1) {
      out.push({
        angle: at(grid.minAngle, grid.maxAngle, grid.angleSteps, a),
        power: at(grid.minPower, grid.maxPower, grid.powerSteps, p),
      });
    }
  }
  return out;
};

export interface ScoredShot {
  readonly aim: AimInput;
  readonly score: number;
}

/** The best-scoring candidate; the first one wins a tie, so the result is deterministic. */
export const bestShot = (
  candidates: readonly AimInput[],
  score: (aim: AimInput) => number,
): ScoredShot => {
  let best: ScoredShot | null = null;
  for (const aim of candidates) {
    const value = score(aim);
    if (best === null || value > best.score) best = { aim, score: value };
  }
  if (best === null) throw new Error("bestShot: no candidate shots");
  return best;
};
