import { rollDie } from "../../kits/card";
import { otherSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome, StepContext } from "../../match/types";
import { applySingle, initialBoard, pipCount } from "./board";
import { createTurnSolver, diceToPlay } from "./turns";
import {
  type BackgammonAction,
  type BackgammonMove,
  type BackgammonState,
  type BackgammonView,
  CHECKERS,
  MOVE_LIMIT,
  POINTS,
} from "./types";

export const createState = ({ firstSeat }: InitContext): BackgammonState => ({
  ...initialBoard(),
  turn: firstSeat,
  phase: "roll",
  remaining: [],
  roll: null,
  moves: 0,
  winner: null,
  capped: false,
});

const isOver = (state: BackgammonState): boolean => state.phase === "over";

/** Every legal single move for `seat` now (empty before the roll, after the end, or off turn). */
export const legalMoves = (state: BackgammonState, seat: Seat): BackgammonMove[] => {
  if (state.phase !== "move" || seat !== state.turn) return [];
  return createTurnSolver(seat).legal(state, state.remaining);
};

export const legalActions = (state: BackgammonState, seat: Seat): BackgammonAction[] => {
  if (isOver(state) || seat !== state.turn) return [];
  if (state.phase === "roll") return [{ type: "roll" }];
  return legalMoves(state, seat).map(({ from, die }) => ({ type: "move", from, die }));
};

const isMoveShape = (action: BackgammonAction): boolean => {
  if (action.type !== "move") return false;
  const { from, die } = action;
  const validFrom = from === "bar" || (Number.isInteger(from) && from >= 0 && from < POINTS);
  return validFrom && Number.isInteger(die) && die >= 1 && die <= 6;
};

export const isLegal = (state: BackgammonState, seat: Seat, action: BackgammonAction): boolean => {
  if (isOver(state) || seat !== state.turn || !action) return false;
  if (action.type === "roll") return state.phase === "roll";
  if (state.phase !== "move" || !isMoveShape(action)) return false;
  return legalMoves(state, seat).some((m) => m.from === action.from && m.die === action.die);
};

/** Pip-count verdict when the game hits `MOVE_LIMIT`: fewer pips wins, equal pips draw. */
const decideByPips = (state: BackgammonState): Seat | "draw" => {
  const red = pipCount(state, "p1");
  const blue = pipCount(state, "p2");
  return red === blue ? "draw" : red < blue ? "p1" : "p2";
};

const finish = (state: BackgammonState, moves: number): BackgammonState => {
  if (moves < MOVE_LIMIT) return { ...state, moves };
  return {
    ...state,
    moves,
    phase: "over",
    remaining: [],
    winner: decideByPips(state),
    capped: true,
  };
};

const roll = (state: BackgammonState, seat: Seat, { rng }: StepContext): BackgammonState => {
  const first = rollDie(rng);
  const second = rollDie(rng);
  const remaining = diceToPlay(first, second);
  const dice = [first, second] as const;
  const playable = createTurnSolver(seat).depth(state, remaining) > 0;
  if (playable) {
    return { ...state, phase: "move", remaining, roll: { seat, dice, blocked: false } };
  }
  const passed: BackgammonState = {
    ...state,
    turn: otherSeat(seat),
    phase: "roll",
    remaining: [],
    roll: { seat, dice, blocked: true },
  };
  return finish(passed, state.moves + 1);
};

const move = (
  state: BackgammonState,
  seat: Seat,
  { from, die }: BackgammonMove,
): BackgammonState => {
  const board = applySingle(state, seat, { from, die });
  const remaining = state.remaining.filter((_, i) => i !== state.remaining.indexOf(die));
  const moved: BackgammonState = { ...state, ...board, remaining };
  if (board.off[seat] >= CHECKERS) {
    return { ...moved, phase: "over", remaining: [], winner: seat, moves: state.moves + 1 };
  }
  const turnOver = remaining.length === 0 || createTurnSolver(seat).depth(moved, remaining) === 0;
  const next: BackgammonState = turnOver
    ? { ...moved, turn: otherSeat(seat), phase: "roll", remaining: [] }
    : moved;
  return finish(next, state.moves + 1);
};

export const apply = (
  state: BackgammonState,
  seat: Seat,
  action: BackgammonAction,
  context: StepContext,
): BackgammonState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`backgammon: ${seat} cannot play ${JSON.stringify(action)} now`);
  }
  return action.type === "roll"
    ? roll(state, seat, context)
    : move(state, seat, { from: action.from, die: action.die });
};

export const outcome = (state: BackgammonState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const view = (state: BackgammonState, seat: Seat): BackgammonView => ({
  ...state,
  you: seat,
});

export const actor = (state: BackgammonState): Seat | null => (isOver(state) ? null : state.turn);

/** Checkers still to bear off, per seat, for the in-round standing (more is better). */
export const score = (state: BackgammonState) => state.off;
