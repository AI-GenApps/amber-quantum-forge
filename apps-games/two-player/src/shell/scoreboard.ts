import type { SaveSchema } from "@web-games/kit";
import type { Seat } from "@web-games/two-player-core";

/** The local tournament: matches won by Red (seat 1) and Blue (seat 2) against a friend, and draws. */
export interface Tally {
  p1: number;
  p2: number;
  draws: number;
}

export const SCOREBOARD_KEY = "duo-arcade.scoreboard";

export const emptyTally = (): Tally => ({ p1: 0, p2: 0, draws: 0 });

const count = (value: unknown): number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : 0;

export const scoreboardSchema: SaveSchema<Tally> = {
  key: SCOREBOARD_KEY,
  version: 1,
  defaults: emptyTally,
  parse(data) {
    if (typeof data !== "object" || data === null || Array.isArray(data)) return null;
    const input = data as Record<string, unknown>;
    return { p1: count(input.p1), p2: count(input.p2), draws: count(input.draws) };
  },
};

/** Adds one finished match to the tally. */
export const recordMatch = (tally: Readonly<Tally>, winner: Seat | "draw"): Tally =>
  winner === "draw"
    ? { ...tally, draws: tally.draws + 1 }
    : { ...tally, [winner]: tally[winner] + 1 };
