/**
 * A timing bar: a marker sweeps back and forth and the player stops it in the sweet spot. The
 * marker position is a pure function of the step count, so a bot and a replay see the same bar.
 */
export interface TimingBarConfig {
  /** Steps for one full sweep, from one end to the other and back. */
  readonly period: number;
  /** Centre of the sweet spot, 0 to 1 along the bar. */
  readonly center: number;
  /** Width of the "perfect" zone, as a fraction of the bar. */
  readonly perfectWidth: number;
  /** Width of the "good" zone around the centre (wider than the perfect zone). */
  readonly goodWidth: number;
  /** Step at which the marker starts at the left end. Default 0. */
  readonly startTick?: number;
}

export type TimingZone = "perfect" | "good" | "miss";

export interface TimingResult {
  /** Where the marker stopped, 0 to 1. */
  readonly position: number;
  readonly zone: TimingZone;
  /** 1 on the centre, falling to 0 at the edge of the good zone and staying 0 beyond. */
  readonly accuracy: number;
  /** Signed distance from the centre; negative is left of it. */
  readonly offset: number;
}

export const createTimingBar = (config: TimingBarConfig): TimingBarConfig => {
  if (!(config.period >= 2)) throw new Error("timing bar: period must be at least 2 steps");
  if (!(config.center >= 0 && config.center <= 1)) {
    throw new Error("timing bar: center must be between 0 and 1");
  }
  if (!(config.perfectWidth > 0) || !(config.goodWidth >= config.perfectWidth)) {
    throw new Error("timing bar: widths must satisfy 0 < perfectWidth <= goodWidth");
  }
  return config;
};

/** Marker position (0 to 1) at a step: a triangle wave, so it slows nowhere and turns at the ends. */
export const timingPosition = (bar: TimingBarConfig, tick: number): number => {
  const phase = ((((tick - (bar.startTick ?? 0)) / bar.period) % 1) + 1) % 1;
  return phase < 0.5 ? phase * 2 : 2 - phase * 2;
};

/** Judges a stop at `position`. */
export const judgeTiming = (bar: TimingBarConfig, position: number): TimingResult => {
  const offset = position - bar.center;
  const distance = Math.abs(offset);
  const zone: TimingZone =
    distance <= bar.perfectWidth / 2 ? "perfect" : distance <= bar.goodWidth / 2 ? "good" : "miss";
  const accuracy = Math.max(0, 1 - distance / (bar.goodWidth / 2));
  return { position, zone, accuracy, offset };
};

/** The player pressed at `tick`. */
export const stopTiming = (bar: TimingBarConfig, tick: number): TimingResult =>
  judgeTiming(bar, timingPosition(bar, tick));

/** Steps (from the start) at which the marker crosses the centre, for a bot that wants to stop there. */
export const ticksAtCenter = (bar: TimingBarConfig, count: number): readonly number[] => {
  const start = bar.startTick ?? 0;
  const out: number[] = [];
  // The marker is at `center` going right at phase center/2 and going left at 1 - center/2.
  const rising = (bar.center / 2) * bar.period;
  const falling = (1 - bar.center / 2) * bar.period;
  for (let sweep = 0; out.length < count; sweep += 1) {
    out.push(start + sweep * bar.period + Math.round(rising));
    if (out.length < count) out.push(start + sweep * bar.period + Math.round(falling));
  }
  return out.sort((a, b) => a - b);
};
