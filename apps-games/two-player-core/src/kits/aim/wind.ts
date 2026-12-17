import type { Rng } from "@web-games/kit";

/** A steady sideways push on every shot. Positive blows to the right, in the seat's own frame. */
export interface Wind {
  readonly accel: number;
}

export interface WindConfig {
  /** The strongest wind, as an acceleration in units per second squared. */
  readonly maxStrength: number;
  /** How far it may change between shots, as a fraction of `maxStrength`. */
  readonly maxChange?: number;
}

export const NO_WIND: Wind = { accel: 0 };

const checkConfig = (config: WindConfig): void => {
  if (!(config.maxStrength >= 0)) throw new Error("wind: maxStrength must not be negative");
};

/** A fresh wind: any strength up to the maximum, either direction. */
export const rollWind = (rng: Rng, config: WindConfig): Wind => {
  checkConfig(config);
  return { accel: rng.float(-1, 1) * config.maxStrength };
};

/** The next wind: the current one nudged by a random amount, kept within the maximum. */
export const driftWind = (wind: Wind, rng: Rng, config: WindConfig): Wind => {
  checkConfig(config);
  const change = (config.maxChange ?? 0.4) * config.maxStrength;
  const next = wind.accel + rng.float(-1, 1) * change;
  return { accel: Math.min(config.maxStrength, Math.max(-config.maxStrength, next)) };
};

export interface WindReading {
  /** -1 blowing left, 0 calm, 1 blowing right. */
  readonly direction: -1 | 0 | 1;
  /** 0 to 1: how strong it is compared with the maximum. */
  readonly level: number;
  /** 0 calm, 1 light, 2 steady, 3 strong: for a read-out and the bars of the wind gauge. */
  readonly bars: 0 | 1 | 2 | 3;
}

/** Turns a wind into what the gauge shows. */
export const readWind = (wind: Wind, maxStrength: number): WindReading => {
  const level = maxStrength > 0 ? Math.min(1, Math.abs(wind.accel) / maxStrength) : 0;
  const direction = level < 0.02 ? 0 : wind.accel < 0 ? -1 : 1;
  const bars = direction === 0 ? 0 : level < 0.34 ? 1 : level < 0.67 ? 2 : 3;
  return { direction, level, bars };
};

/** Mirrors the wind for the top seat, whose frame is turned half a turn. */
export const windForSeatFrame = (wind: Wind, seat: "p1" | "p2"): Wind =>
  seat === "p1" ? wind : { accel: -wind.accel };
