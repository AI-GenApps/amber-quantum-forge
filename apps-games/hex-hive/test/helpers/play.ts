import { legalMoves, slideBoard } from "@web-games/hex-hive-core";
import type { Session, SessionState } from "../../src/game/session";

/** Plays legal swipes (cycling through the legal directions) until the game is over. */
export const playOut = (session: Session, limit = 4000): number => {
  let played = 0;
  for (;;) {
    const state = session.state.get();
    if (!state || state.over || played >= limit) return played;
    const moves = legalMoves(state.history.present);
    const move = moves[played % moves.length];
    if (move === undefined) return played;
    session.swipe(move);
    played += 1;
  }
};

/** A greedy bot (prefers merges, empty cells and the south-west corner) that makes the queen in about 600 moves. */
export const playUntilWin = (session: Session, limit = 4000): boolean => {
  const bias = [0, 2, 3, 2, 0, 0];
  for (let played = 0; played < limit; played += 1) {
    const state = session.state.get();
    if (!state || state.over) return false;
    if (state.winPending) return true;
    const present = state.history.present;
    let best = legalMoves(present)[0];
    let bestScore = Number.NEGATIVE_INFINITY;
    for (const direction of legalMoves(present)) {
      const slid = slideBoard(present.cells, direction);
      const score =
        slid.gain * 2 + slid.cells.filter((tier) => tier === 0).length * 5 + (bias[direction] ?? 0);
      if (score > bestScore) {
        bestScore = score;
        best = direction;
      }
    }
    if (best === undefined) return false;
    session.swipe(best);
  }
  return false;
};

/** The running game; a test that asks for it before starting one fails loudly. */
export const live = (session: Session): SessionState => {
  const state = session.state.get();
  if (!state) throw new Error("no game is running");
  return state;
};
