import type { Rng } from "@web-games/kit";
import type { Clock } from "../../loop/clock";
import type { Seat } from "../../match/seats";
import {
  advanceRound,
  armRound,
  DEFAULT_REACTION_CONFIG,
  idleRound,
  type PressResult,
  pressRound,
  type ReactionConfig,
  type ReactionRound,
} from "./round";

export interface DelayRange {
  /** Shortest wait before the cue. */
  readonly min: number;
  /** Longest wait before the cue. */
  readonly max: number;
}

/** A random wait, drawn from the seeded generator. */
export const drawDelay = (rng: Rng, range: DelayRange): number => {
  if (!(range.min >= 0) || !(range.max >= range.min)) {
    throw new Error(`drawDelay: need 0 <= min <= max, got ${range.min} to ${range.max}`);
  }
  return range.min + rng.next() * (range.max - range.min);
};

/**
 * A run of waits for a whole match, drawn up front so a replay and a bot see the same cues. A wait
 * that lands within `minGap` of the one before is drawn again (up to eight tries), so two cues in
 * a row never arrive after almost the same time.
 */
export const planDelays = (rng: Rng, range: DelayRange, count: number, minGap = 0): number[] => {
  const out: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const last = out.at(-1);
    let delay = drawDelay(rng, range);
    for (let attempt = 0; attempt < 8 && last !== undefined; attempt += 1) {
      if (Math.abs(delay - last) >= minGap) break;
      delay = drawDelay(rng, range);
    }
    out.push(delay);
  }
  return out;
};

export interface CueSchedulerOptions {
  readonly rng: Rng;
  /** The source of time. A game core can pass a step counter wrapped as a clock. */
  readonly clock: Clock;
  readonly delay: DelayRange;
  readonly config?: ReactionConfig;
}

export interface CueScheduler {
  /** The round as it stands now (advanced to the current time). */
  round(): ReactionRound;
  /** Starts a round: waits a random time, then the cue shows. Returns the wait. */
  arm(): number;
  /** A seat presses now. */
  press(seat: Seat): PressResult;
  /** Reads the clock and moves the round on; true once the cue is showing for the first time. */
  poll(): boolean;
  /** Back to idle. */
  reset(): void;
}

/**
 * The reaction kit's scheduler: it draws the random delay from the seeded rng, reads time from the
 * injected clock and keeps the round. Presses while the cue is still hidden are false starts.
 */
export const createCueScheduler = (options: CueSchedulerOptions): CueScheduler => {
  const config = options.config ?? DEFAULT_REACTION_CONFIG;
  let current = idleRound();

  const sync = (): ReactionRound => {
    current = advanceRound(current, options.clock.now(), config);
    return current;
  };

  return {
    round: sync,
    arm() {
      const delay = drawDelay(options.rng, options.delay);
      current = armRound(options.clock.now(), delay);
      return delay;
    },
    press(seat) {
      const result = pressRound(current, seat, options.clock.now(), config);
      current = result.round;
      return result;
    },
    poll() {
      const before = current.phase;
      sync();
      return before === "waiting" && current.phase !== "waiting";
    },
    reset() {
      current = idleRound();
    },
  };
};
