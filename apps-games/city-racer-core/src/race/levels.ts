import type { Difficulty } from "./types";

/** How hard someone drives: cornering in g, braking in m/s^2, top speed in m/s. */
interface Pace {
  corner: number;
  braking: number;
  top: number;
}

export interface Level {
  /** Vesper, Juno, Marlow. */
  rivals: readonly [Pace, Pace, Pace];
  /** Seconds between one rival's mistakes, about. */
  mistakeEvery: number;
  /** Most a rival behind the player speeds up, as a share. */
  hurry: number;
  traffic: number;
}

const pace = (corner: number, braking: number, top: number): Pace => ({ corner, braking, top });

export const LEVELS: Record<Difficulty, Level> = {
  easy: {
    rivals: [pace(0.88, 8, 45.5), pace(0.82, 8, 44.5), pace(0.76, 7.5, 43.5)],
    mistakeEvery: 35,
    hurry: 0.03,
    traffic: 6,
  },
  medium: {
    rivals: [pace(0.95, 9, 48), pace(0.89, 9, 47), pace(0.83, 8.5, 46)],
    mistakeEvery: 60,
    hurry: 0.03,
    traffic: 8,
  },
  hard: {
    rivals: [pace(1.26, 11, 58.2), pace(1.2, 11, 56.7), pace(1.14, 10.5, 55.2)],
    mistakeEvery: 120,
    hurry: 0.02,
    traffic: 10,
  },
};

/**
 * How much more pace the rivals have on a circuit, by its id, as a multiple. Long straights would
 * otherwise leave the slower levels far behind, and many sharp corners the fastest one.
 */
export const ROUTE_PACE: Record<
  string,
  Partial<Record<Difficulty, { top?: number; corner?: number }>>
> = {
  "hudson-run": { easy: { top: 1.1 }, medium: { top: 1.2 } },
  "seaport-dash": { hard: { corner: 1.12 } },
};

/** A rival ahead of the player eases off, one behind hurries. Only its pace changes. */
export const CATCH_UP = {
  /** Metres of gap where it starts and where it is full. */
  from: 20,
  full: 140,
  ease: 0.07,
  /** Most the pace changes in a second. */
  change: 0.01,
  /** Off over the last metres of the race. */
  off: 300,
};

export interface Profile extends Pace {
  /** Share of the racing line followed: 0 is the middle of the road. */
  line: number;
}

/** Scripted players for the balance tests and the dev build. */
export const PLAYERS = {
  steady: { line: 0, corner: 1.25, braking: 10, top: 56 },
  quick: { line: 0.5, corner: 1.35, braking: 10.5, top: 60 },
  expert: { line: 0.7, corner: 1.75, braking: 12.5, top: 64 },
} satisfies Record<string, Profile>;
