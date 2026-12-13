import { newGame } from "./deal";
import { applyMove, isWon } from "./game";
import type { DealSpec, GameState, Move } from "./types";

export interface RedoEntry {
  readonly move: Move;
  readonly state: GameState;
}

export interface Session {
  readonly deal: DealSpec;
  readonly state: GameState;
  readonly past: readonly GameState[];
  readonly log: readonly Move[];
  readonly future: readonly RedoEntry[];
  readonly hints: number;
  readonly undos: number;
}

export const startSession = (deal: DealSpec): Session => ({
  deal,
  state: newGame(deal),
  past: [],
  log: [],
  future: [],
  hints: 0,
  undos: 0,
});

export const playMove = (session: Session, m: Move): Session | null => {
  const next = applyMove(session.state, m);
  if (next === null) return null;
  return {
    ...session,
    state: next,
    past: [...session.past, session.state],
    log: [...session.log, m],
    future: [],
  };
};

export const canUndo = (session: Session): boolean => session.past.length > 0;
export const canRedo = (session: Session): boolean => session.future.length > 0;

export const undo = (session: Session): Session => {
  const previous = session.past[session.past.length - 1];
  const last = session.log[session.log.length - 1];
  if (previous === undefined || last === undefined) return session;
  return {
    ...session,
    state: previous,
    past: session.past.slice(0, -1),
    log: session.log.slice(0, -1),
    future: [...session.future, { move: last, state: session.state }],
    undos: session.undos + 1,
  };
};

export const redo = (session: Session): Session => {
  const entry = session.future[session.future.length - 1];
  if (entry === undefined) return session;
  return {
    ...session,
    state: entry.state,
    past: [...session.past, session.state],
    log: [...session.log, entry.move],
    future: session.future.slice(0, -1),
  };
};

export const restart = (session: Session): Session => ({
  ...startSession(session.deal),
  hints: session.hints,
  undos: session.undos,
});

export const useHint = (session: Session): Session => ({ ...session, hints: session.hints + 1 });

export const sessionWon = (session: Session): boolean => isWon(session.state);
