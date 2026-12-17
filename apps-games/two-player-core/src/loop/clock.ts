/** A source of time in milliseconds. The app passes the real one; tests pass a manual one. */
export interface Clock {
  now(): number;
}

export interface ManualClock extends Clock {
  /** Moves time forward. */
  advance(ms: number): void;
  set(ms: number): void;
}

export const createManualClock = (start = 0): ManualClock => {
  let time = start;
  return {
    now: () => time,
    advance(ms) {
      if (!(ms >= 0)) throw new Error(`manual clock: cannot move back by ${ms} ms`);
      time += ms;
    },
    set(ms) {
      time = ms;
    },
  };
};
