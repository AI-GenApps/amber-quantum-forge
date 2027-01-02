import type { Seat } from "../../match/seats";
import type { Trick } from "./types";

/**
 * Who wins the hand after these tricks: a seat, `tied` when all three tie, or undefined while it is
 * still open.
 */
export function handWinner(tricks: readonly Trick[], tied: Seat | null): Seat | null | undefined {
  const [first, second, third] = tricks;
  for (const seat of ["p1", "p2"] as const)
    if (tricks.filter((trick) => trick === seat).length >= 2) return seat;
  if (second === undefined) return undefined;
  if (first === "tie" && second !== "tie") return second;
  if (first !== "tie" && second === "tie") return first;
  if (third === undefined) return undefined;
  if (third !== "tie") return third;
  return first === "tie" ? tied : first;
}

/** Who led trick `index`: the winner of the one before, or after a tie the same seat again. */
export function leader(tricks: readonly Trick[], starter: Seat, index: number): Seat {
  let seat = starter;
  for (const trick of tricks.slice(0, index)) if (trick !== "tie") seat = trick;
  return seat;
}

export const trickWinner = (p1: number, p2: number): Trick =>
  p1 === p2 ? "tie" : p1 > p2 ? "p1" : "p2";
