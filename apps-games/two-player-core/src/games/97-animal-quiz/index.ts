import type { GameCore } from "../../match/types";
import {
  createDeductionBot,
  createDeductionCore,
  type DeductionAction,
  type DeductionState,
  type DeductionView,
} from "../2-mystery-faces/deduction";
import { roster } from "./roster";

export * from "./roster";

/** Catalog metadata for game 97. */
export const metadata = {
  id: 97,
  slug: "animal-quiz",
  name: "Animal Quiz",
  arch: "OT",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/** Bot class M: the shared deduction bot (even split, worst case) over the animal roster. */
export const animalQuizBot = createDeductionBot(roster);

/**
 * Hidden-animal deduction on game 2's shared engine: each seat secretly picks one of 24 animals,
 * then the seats take turns asking one of 18 yes/no questions about the rival's animal (the answer
 * stays on screen until the seat taps "done") or guess. A right guess wins the round, a wrong one
 * loses it. First to 2 round wins, at most 3 rounds; no draw.
 */
export const animalQuizCore: GameCore<DeductionState, DeductionAction, DeductionView> =
  createDeductionCore("97-animal-quiz", roster, animalQuizBot);

export const core = animalQuizCore;
export const meta = metadata;
