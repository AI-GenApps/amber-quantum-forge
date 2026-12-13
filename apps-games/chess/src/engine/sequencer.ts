import type { Color } from "@web-games/chess-core";
import { type Score, toWhite } from "./score";
import { parseBestMove, parseInfo, type UciInfo } from "./uci";

export const SEARCH_DEPTH = 15;

export const INIT_COMMANDS: readonly string[] = ["uci", "isready"];

interface Search {
  readonly id: number;
  readonly fen: string;
  readonly turn: Color;
}

/**
 * Pure state for a single-threaded UCI engine that answers commands in order.
 * Every `go` produces exactly one `bestmove`, even when it was stopped, so
 * `pending` lists the searches whose bestmove has not arrived yet. Output always
 * belongs to the oldest pending search; it is current only if that search is
 * also `current` (the newest, and not cancelled), otherwise it is stale and dropped.
 */
export interface SequencerState {
  readonly nextId: number;
  readonly pending: readonly Search[];
  readonly current: number | null;
}

export const createSequencer = (): SequencerState => ({ nextId: 1, pending: [], current: null });

export const fenTurn = (fen: string): Color => (fen.split(/\s+/)[1] === "b" ? 1 : 0);

/**
 * A new position arrived: stop whatever is running, set the position and search.
 * "stop" is always sent, it is harmless when the engine is idle.
 */
export const submitFen = (
  state: SequencerState,
  fen: string,
  depth = SEARCH_DEPTH,
): { state: SequencerState; commands: string[] } => {
  const search: Search = { id: state.nextId, fen, turn: fenTurn(fen) };
  return {
    state: { nextId: search.id + 1, pending: [...state.pending, search], current: search.id },
    commands: ["stop", `position fen ${fen}`, `go depth ${depth}`],
  };
};

/** Stop without starting a new search (board hidden, bar switched off). */
export const cancelSearch = (
  state: SequencerState,
): { state: SequencerState; commands: string[] } => ({
  state: { ...state, current: null },
  commands: ["stop"],
});

export type SequencerEvent =
  | {
      readonly kind: "info";
      readonly searchId: number;
      readonly fen: string;
      readonly info: UciInfo;
      readonly white: Score;
    }
  | {
      readonly kind: "bestmove";
      readonly searchId: number;
      readonly fen: string;
      readonly move: string;
    }
  | { readonly kind: "stale" }
  | { readonly kind: "ignored" };

const IGNORED: SequencerEvent = { kind: "ignored" };
const STALE: SequencerEvent = { kind: "stale" };

/** Feed one line of engine output; returns the next state and what to do with the line. */
export const receive = (
  state: SequencerState,
  line: string,
): { state: SequencerState; event: SequencerEvent } => {
  const oldest = state.pending[0];
  const bestmove = parseBestMove(line);
  if (bestmove !== null) {
    if (oldest === undefined) return { state, event: IGNORED };
    const rest = { ...state, pending: state.pending.slice(1) };
    if (oldest.id !== state.current) return { state: rest, event: STALE };
    return {
      state: rest,
      event: { kind: "bestmove", searchId: oldest.id, fen: oldest.fen, move: bestmove.move },
    };
  }
  const info = parseInfo(line);
  if (info === null || oldest === undefined) return { state, event: IGNORED };
  if (oldest.id !== state.current) return { state, event: STALE };
  return {
    state,
    event: {
      kind: "info",
      searchId: oldest.id,
      fen: oldest.fen,
      info,
      white: toWhite(info.score, oldest.turn),
    },
  };
};

export const isSearching = (state: SequencerState): boolean => state.pending.length > 0;
