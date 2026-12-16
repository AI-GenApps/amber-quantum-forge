import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import type { DeductionAction, DeductionState } from "../2-mystery-faces/deduction";
import { core as animalQuizCore } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

export const fresh = (firstSeat: Seat = "p1", seed = 1): DeductionState =>
  animalQuizCore.init({
    seed,
    options: {},
    rng: makeRng(seed),
    firstSeat,
    mode: "friend",
    level: null,
  });

export const play = (state: DeductionState, seat: Seat, action: DeductionAction): DeductionState =>
  animalQuizCore.apply(state, seat, action, { rng: makeRng(1) });

/** Both seats pick: `first` is the animal of the seat that moves first, `second` the other's. */
export const picked = (first: number, second: number, firstSeat: Seat = "p1"): DeductionState => {
  const other: Seat = firstSeat === "p1" ? "p2" : "p1";
  const a = play(fresh(firstSeat), firstSeat, { kind: "pick", face: first });
  return play(a, other, { kind: "pick", face: second });
};

/** The seat to move asks `question` and closes the answer: the turn then passes to the rival. */
export const askAndDone = (state: DeductionState, question: number): DeductionState => {
  const seat = state.turn;
  return play(play(state, seat, { kind: "ask", question }), seat, { kind: "done" });
};
