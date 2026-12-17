import type { Rng } from "@web-games/kit";
import { rollDie } from "../../kits/card";
import { otherSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import { isValidShut, subsetsSumming, sumOf, withoutTiles } from "./tiles";
import { ALL_TILES, type Dice, type ShutAction, type ShutState, type ShutView } from "./types";

export const initialState = ({ firstSeat }: InitContext): ShutState => ({
  firstSeat,
  turn: firstSeat,
  phase: "roll",
  open: { p1: ALL_TILES, p2: ALL_TILES },
  dice: null,
  stuck: false,
  scores: { p1: null, p2: null },
  winner: null,
});

const sumOfRoll = (dice: Dice): number => dice[0] + dice[1];

/** Why `action` is not allowed now, or null when it is. */
export const actionError = (state: ShutState, seat: Seat, action: ShutAction): string | null => {
  if (state.phase === "done") return "the round is over";
  if (seat !== state.turn) return "it is not this seat's turn";
  if (action.type === "roll") return state.phase === "roll" ? null : "shut tiles before rolling";
  if (state.phase !== "shut" || state.dice === null) return "roll the dice first";
  if (!Array.isArray(action.tiles)) return "tiles must be a list";
  return isValidShut(state.open[seat], action.tiles, sumOfRoll(state.dice))
    ? null
    : "the tiles must be open, distinct and add up to the roll";
};

export const isLegal = (state: ShutState, seat: Seat, action: ShutAction): boolean =>
  actionError(state, seat, action) === null;

/** Ends the turn of `seat`: records its score, then hands over or decides the round. */
const endTurn = (state: ShutState, seat: Seat): ShutState => {
  const score = sumOf(state.open[seat]);
  const scores = { ...state.scores, [seat]: score };
  if (seat === state.firstSeat) {
    return { ...state, scores, turn: otherSeat(seat), phase: "roll" };
  }
  const first = scores[state.firstSeat] as number;
  const winner = score < first ? seat : score > first ? state.firstSeat : "draw";
  return { ...state, scores, phase: "done", winner };
};

/** The second seat wins the moment its open tiles fall below the first seat's score. */
const settleAfterShut = (state: ShutState, seat: Seat): ShutState => {
  const open = state.open[seat];
  if (open.length === 0) return endTurn({ ...state, stuck: false }, seat);
  const first = state.scores[state.firstSeat];
  if (seat !== state.firstSeat && first !== null && sumOf(open) < first) {
    return endTurn({ ...state, stuck: false }, seat);
  }
  return { ...state, stuck: false, phase: "roll" };
};

export const apply = (state: ShutState, seat: Seat, action: ShutAction, rng: Rng): ShutState => {
  const error = actionError(state, seat, action);
  if (error !== null) throw new Error(`shut the box: ${error}`);
  if (action.type === "roll") {
    const dice: Dice = [rollDie(rng), rollDie(rng)];
    const rolled = { ...state, dice };
    if (subsetsSumming(state.open[seat], sumOfRoll(dice)).length === 0) {
      return endTurn({ ...rolled, stuck: true }, seat);
    }
    return { ...rolled, stuck: false, phase: "shut" };
  }
  const shut = {
    ...state,
    open: { ...state.open, [seat]: withoutTiles(state.open[seat], action.tiles) },
  };
  return settleAfterShut(shut, seat);
};

/** Every legal action for `seat`: a roll, or every matching set of tiles. */
export const legalActions = (state: ShutState, seat: Seat): ShutAction[] => {
  if (state.phase === "done" || seat !== state.turn) return [];
  if (state.phase === "roll") return [{ type: "roll" }];
  if (state.dice === null) return [];
  return subsetsSumming(state.open[seat], sumOfRoll(state.dice)).map(
    (tiles): ShutAction => ({ type: "shut", tiles }),
  );
};

export const outcome = (state: ShutState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

/** In-round standing: the sum of open tiles, lower is better. */
export const standing = (state: ShutState): { p1: number; p2: number } => ({
  p1: sumOf(state.open.p1),
  p2: sumOf(state.open.p2),
});

export const view = (state: ShutState, seat: Seat): ShutView => ({
  you: seat,
  firstSeat: state.firstSeat,
  turn: state.turn,
  phase: state.phase,
  open: state.open,
  dice: state.dice,
  stuck: state.stuck,
  scores: state.scores,
  target: state.scores[state.firstSeat],
  winner: state.winner,
});
