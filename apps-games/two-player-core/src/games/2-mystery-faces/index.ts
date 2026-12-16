import type { GameCore } from "../../match/types";
import type { DeductionAction, DeductionRoster, DeductionState, DeductionView } from "./deduction";
import { createDeductionBot, createDeductionCore } from "./deduction";
import { FACES, type Face } from "./faces";
import { QUESTIONS } from "./questions";

export * from "./deduction";
export * from "./faces";
export { QUESTIONS } from "./questions";

/** Catalog metadata for game 2. */
export const metadata = {
  id: 2,
  slug: "mystery-faces",
  name: "Mystery Faces",
  arch: "OT",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/** The roster of 30 faces and the 18 questions. */
export const roster: DeductionRoster<Face> = { items: FACES, questions: QUESTIONS };

export const mysteryFacesBot = createDeductionBot(roster);

/**
 * Hidden-face deduction: each seat secretly picks one of 30 faces, then the seats take turns asking
 * one question from the menu about the rival's face (the game answers) or guessing. A right guess
 * wins the round, a wrong guess loses it. First to 2 round wins, at most 3 rounds; no draw.
 */
export const core: GameCore<DeductionState, DeductionAction, DeductionView> = createDeductionCore(
  "2-mystery-faces",
  roster,
  mysteryFacesBot,
);

export const mysteryFacesCore = core;
export const mysteryFacesMetadata = metadata;
export const meta = metadata;
