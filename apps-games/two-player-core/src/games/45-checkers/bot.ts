import { createMinimaxBot, type MinimaxOptions, type SearchModel } from "../../bot/minimax";
import type { Bot } from "../../bot/types";
import { GRID_WIN_SCORE, type GridView } from "../../kits/grid";
import type { Seat } from "../../match/seats";
import { evaluateCheckers } from "./evaluate";
import type { CheckersState } from "./rules";
import { type CheckersAction, isJump, QUIET_LIMIT } from "./rules";
import { type Turn, turnsOf } from "./turns";

export type CheckersView = GridView<CheckersState>;

/** Captures still pending at a leaf are played out this many turns deep before the position is scored. */
export const QUIESCENCE_DEPTH = 4;

/**
 * The value of a finished position for `seat`, or null while the game goes on. A seat with no turn
 * left loses, and a win is worth more the sooner it comes, so the search finishes games.
 */
export const terminalValue = (view: CheckersView, seat: Seat): number | null => {
  let winner = view.winner;
  if (winner === null && view.quiet >= QUIET_LIMIT) winner = "draw";
  if (winner === null && turnsOf(view).length === 0) winner = view.turn === "p1" ? "p2" : "p1";
  if (winner === null) return null;
  if (winner === "draw") return 0;
  const value = GRID_WIN_SCORE - view.plies;
  return winner === seat ? value : -value;
};

/** Searches captures to the end so a leaf is never scored in the middle of an exchange. */
const settle = (view: CheckersView, seat: Seat, depth: number): number => {
  const done = terminalValue(view, seat);
  if (done !== null) return done;
  const turns = turnsOf(view);
  const first = turns[0];
  if (depth <= 0 || first === undefined || !first.hops.some(isJump)) {
    return evaluateCheckers(view, seat);
  }
  const maximizing = view.turn === seat;
  let best = maximizing ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY;
  for (const turn of turns) {
    const value = settle(turn.after, seat, depth - 1);
    best = maximizing ? Math.max(best, value) : Math.min(best, value);
  }
  return best;
};

/** The search model: one search move is a whole turn (a jump chain counts as one). */
export const checkersModel: SearchModel<CheckersView, Turn<CheckersView>> = {
  seatOf: (view) => view.you,
  turnOf: (view) => view.turn,
  actions: (view) => turnsOf(view),
  play: (_view, turn) => turn.after,
  terminal: terminalValue,
  evaluate: (view, seat) => settle(view, seat, QUIESCENCE_DEPTH),
};

/** Depth in turns, blunder rate (a random legal turn), and the node budget per decision. */
export const CHECKERS_SEARCH: MinimaxOptions = {
  maxNodes: 24_000,
  levels: {
    1: { depth: 2, blunder: 0.3 },
    2: { depth: 5, blunder: 0.08 },
    3: { depth: 9, blunder: 0 },
  },
};

const search = createMinimaxBot(checkersModel, CHECKERS_SEARCH);

/**
 * Bot class H: alpha-beta over whole turns (a jump chain is one move), captures searched out at the
 * leaves, a material, advancement, centre, mobility and hanging-piece evaluation, and a faster win
 * scoring higher. It plays the first hop of the turn it chose; in the middle of a chain the next call
 * searches the rest of that chain, so it only ever plays hops a player could. The forced capture
 * holds at every level, because the rules only offer capturing turns when one exists.
 */
export const checkersBot: Bot<CheckersView, CheckersAction> = {
  pick(view, rng, level) {
    const turn = search.pick(view, rng, level);
    return turn.hops[0] as CheckersAction;
  },
};
