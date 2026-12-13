import type { Save } from "@web-games/tide-tiles-core";

/** The unfinished or finished daily run: encoded swipes so a result can be submitted later. */
export interface DailyRun {
  readonly date: string;
  readonly moves: string;
  readonly finished: boolean;
}

/** Device-only state next to the core save (which is what cloud sync will carry). */
export interface Meta {
  readonly version: 1;
  readonly onboarded: boolean;
  /** Colour-blind friendly tile palette. */
  readonly colourBlind: boolean;
  /** Draws the tile value on every tile (an aid; the default look is shells only). */
  readonly showNumbers: boolean;
  /** Undos left in the classic run in progress. */
  readonly undosLeft: number;
  readonly dailyRun: DailyRun | null;
}

export type { Save };
