import type { Seat } from "../../match/seats";
import { applySingle, boardKey, singleMoves } from "./board";
import type { BackgammonMove, Board } from "./types";

/** A whole turn as a bot plans it: the single moves in order and the board they leave. */
export interface TurnPlan {
  readonly moves: readonly BackgammonMove[];
  readonly board: Board;
}

export const without = (dice: readonly number[], die: number): number[] => {
  const index = dice.indexOf(die);
  return index < 0 ? [...dice] : [...dice.slice(0, index), ...dice.slice(index + 1)];
};

/** Doubles: four of one value. Two different dice: the higher-die rule can apply. */
const hasTwoDifferent = (dice: readonly number[]): boolean =>
  dice.length === 2 && dice[0] !== dice[1];

/**
 * The turn rules for one seat: play as many dice as possible, and when only one of two different dice
 * can be played, the higher. The depth of each position is memoised, so a doubles turn (four moves)
 * stays cheap. A solver is cheap to make; make one per decision.
 */
export interface TurnSolver {
  /** Most dice that can still be played from this position. */
  depth(board: Board, remaining: readonly number[]): number;
  /** Single moves that keep a full-length turn possible (and obey the higher-die rule). */
  legal(board: Board, remaining: readonly number[]): BackgammonMove[];
  /** Every distinct whole turn, deduplicated by the board it leaves. */
  plans(board: Board, remaining: readonly number[]): TurnPlan[];
}

export const createTurnSolver = (seat: Seat): TurnSolver => {
  const memo = new Map<string, number>();

  const depth = (board: Board, remaining: readonly number[]): number => {
    if (remaining.length === 0) return 0;
    const key = `${boardKey(board)}#${remaining.join("")}`;
    const known = memo.get(key);
    if (known !== undefined) return known;
    let best = 0;
    for (const move of singleMoves(board, seat, remaining)) {
      best = Math.max(
        best,
        1 + depth(applySingle(board, seat, move), without(remaining, move.die)),
      );
      if (best === remaining.length) break;
    }
    memo.set(key, best);
    return best;
  };

  const legal = (board: Board, remaining: readonly number[]): BackgammonMove[] => {
    const total = depth(board, remaining);
    if (total === 0) return [];
    const moves = singleMoves(board, seat, remaining).filter(
      (move) => 1 + depth(applySingle(board, seat, move), without(remaining, move.die)) === total,
    );
    if (total === 1 && hasTwoDifferent(remaining)) {
      const higher = Math.max(...remaining);
      const highMoves = moves.filter((move) => move.die === higher);
      if (highMoves.length > 0) return highMoves;
    }
    return moves;
  };

  const plans = (board: Board, remaining: readonly number[]): TurnPlan[] => {
    const finals = new Map<string, TurnPlan>();
    const seen = new Set<string>();
    const walk = (current: Board, dice: readonly number[], moves: readonly BackgammonMove[]) => {
      const key = `${boardKey(current)}#${dice.join("")}`;
      if (seen.has(key)) return;
      seen.add(key);
      const options = legal(current, dice);
      if (options.length === 0) {
        const final = boardKey(current);
        if (!finals.has(final)) finals.set(final, { moves, board: current });
        return;
      }
      for (const move of options) {
        walk(applySingle(current, seat, move), without(dice, move.die), [...moves, move]);
      }
    };
    walk(board, remaining, []);
    return [...finals.values()];
  };

  return { depth, legal, plans };
};

/** The two dice of a roll as the list of dice to play: four of a kind after doubles. */
export const diceToPlay = (first: number, second: number): number[] =>
  first === second
    ? [first, first, first, first]
    : [Math.max(first, second), Math.min(first, second)];
