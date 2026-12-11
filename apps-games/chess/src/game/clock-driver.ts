import {
  type ClockState,
  type Color,
  createClock,
  flaggedColor,
  pauseClock,
  pressClock,
  remainingMs,
  resumeClock,
  switchClock,
  type TimeControl,
} from "@web-games/chess-core";

export interface ClockDriver {
  timed(): boolean;
  state(): ClockState | null;
  running(): boolean;
  remaining(color: Color): number;
  expired(): Color | null;
  pause(): void;
  resume(): void;
  press(): void;
  switchTo(turn: Color): void;
  snapshot(): ClockState | null;
}

export const initialClock = (
  control: TimeControl | null,
  resume: ClockState | null,
  turn: Color,
): ClockState | null => {
  if (resume !== null) return resume.turn === turn ? resume : { ...resume, turn };
  return control === null ? null : createClock(control, turn);
};

export const createClockDriver = (initial: ClockState | null, now: () => number): ClockDriver => {
  let clock = initial;
  const apply = (change: (state: ClockState, at: number) => ClockState): void => {
    if (clock !== null) clock = change(clock, now());
  };
  return {
    timed: () => clock !== null,
    state: () => clock,
    running: () => clock !== null && clock.since !== null,
    remaining: (color) =>
      clock === null ? Number.POSITIVE_INFINITY : remainingMs(clock, color, now()),
    expired: () => (clock === null ? null : flaggedColor(clock, now())),
    pause: () => apply((state, at) => pauseClock(state, at)),
    resume: () => apply((state, at) => resumeClock(state, at)),
    press: () => apply((state, at) => pressClock(state, at)),
    switchTo: (turn) => apply((state, at) => switchClock(state, turn, at)),
    snapshot: () => (clock === null ? null : pauseClock(clock, now())),
  };
};
