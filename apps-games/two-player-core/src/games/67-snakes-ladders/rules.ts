import type { Rng } from "@web-games/kit";
import { rollDie } from "../../kits/card/dice";
import { otherSeat, type Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import { DIE_SIDES, jumpAt, LAST_SQUARE } from "./board";
import type { SnakesAction, SnakesMove, SnakesState, SnakesView } from "./types";

export const initialState = (firstSeat: Seat): SnakesState => ({
  tokens: { p1: 0, p2: 0 },
  turn: firstSeat,
  winner: null,
  lastMove: null,
  rolls: 0,
});

/**
 * Moves a token by a die value. The token steps square by square; on landing a snake or ladder
 * moves it once (no chains). A landing on or past square 100 wins before any jump is looked at.
 */
export const moveToken = (seat: Seat, from: number, roll: number): SnakesMove => {
  const land = from + roll;
  const last = Math.min(land, LAST_SQUARE);
  const steps = Array.from({ length: last - from }, (_, i) => from + 1 + i);
  if (land >= LAST_SQUARE) return { seat, roll, from, steps, jump: null, to: LAST_SQUARE };
  const jump = jumpAt(land);
  return { seat, roll, from, steps, jump, to: jump ? jump.to : land };
};

export const isLegal = (state: SnakesState, seat: Seat, action: SnakesAction): boolean =>
  state.winner === null && seat === state.turn && action?.type === "roll";

export const apply = (state: SnakesState, seat: Seat, rng: Rng): SnakesState => {
  const move = moveToken(seat, state.tokens[seat], rollDie(rng, DIE_SIDES));
  return {
    tokens: { ...state.tokens, [seat]: move.to },
    turn: otherSeat(seat),
    winner: move.to >= LAST_SQUARE ? seat : null,
    lastMove: move,
    rolls: state.rolls + 1,
  };
};

export const outcome = (state: SnakesState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const view = (state: SnakesState, seat: Seat): SnakesView => ({
  you: seat,
  turn: state.turn,
  tokens: state.tokens,
  winner: state.winner,
  lastMove: state.lastMove,
  lastRoll: state.lastMove?.roll ?? null,
  rolls: state.rolls,
});
