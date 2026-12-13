import { Board, HISTORY_CAPACITY, START_FEN } from "./board";
import { evaluate } from "./eval";
import { parseUciMove } from "./notation";
import { drive, driveSync, iterate } from "./search-deep";
import { type InfoLine, type SearchLimits, type SearchResult, SearchState } from "./search-state";
import { TranspositionTable } from "./tt";
import { BLACK } from "./types";
import { yieldNow } from "./yield";

export interface Budget {
  softMs: number;
  hardMs: number;
}

const OVERHEAD_MS = 8;

export const budgetFor = (limits: SearchLimits, side: number): Budget => {
  if (limits.infinite)
    return { softMs: Number.POSITIVE_INFINITY, hardMs: Number.POSITIVE_INFINITY };
  if (limits.movetime !== undefined) {
    const time = Math.max(1, limits.movetime - OVERHEAD_MS);
    return { softMs: time, hardMs: time };
  }
  const remaining = side === BLACK ? limits.btime : limits.wtime;
  if (remaining === undefined) {
    return { softMs: Number.POSITIVE_INFINITY, hardMs: Number.POSITIVE_INFINITY };
  }
  const increment = (side === BLACK ? limits.binc : limits.winc) ?? 0;
  const moves = Math.max(1, Math.min(limits.movestogo ?? 30, 50));
  const target = Math.max(5, remaining / moves + increment * 0.8);
  const hard = Math.max(5, Math.min(target * 3, remaining * 0.4 - OVERHEAD_MS));
  return { softMs: Math.min(target * 0.7, hard), hardMs: hard };
};

export interface SearchOptions {
  onInfo?: (info: InfoLine) => void;
  shouldStop?: () => boolean;
}

// A board, a transposition table and the search machinery behind one engine instance.
export class Searcher {
  readonly board = new Board();
  readonly tt: TranspositionTable;
  readonly state: SearchState;

  constructor(hashMegabytes = 16) {
    this.tt = new TranspositionTable(hashMegabytes);
    this.state = new SearchState(this.board, this.tt);
    this.board.setFen(START_FEN);
  }

  setHash(megabytes: number): void {
    this.tt.resize(megabytes);
  }

  newGame(): void {
    this.tt.clear();
    this.state.resetHeuristics();
  }

  setFen(fen: string): string | null {
    return this.board.setFen(fen);
  }

  playUci(text: string): boolean {
    if (this.board.hply >= HISTORY_CAPACITY - 300) return false;
    const move = parseUciMove(this.board, text);
    if (move === 0) return false;
    return this.board.make(move);
  }

  evaluate(): number {
    return evaluate(this.board);
  }

  private prepare(limits: SearchLimits, options: SearchOptions) {
    const budget = budgetFor(limits, this.board.turn);
    const state = this.state;
    state.nodeLimit = limits.nodes ?? Number.POSITIVE_INFINITY;
    state.hardDeadline = performance.now() + budget.hardMs;
    state.shouldStop = options.shouldStop ?? (() => false);
    state.aborted = false;
    state.canAbort = true;
    return iterate(state, {
      limits,
      softMs: budget.softMs,
      onInfo: options.onInfo ?? (() => {}),
    });
  }

  search(limits: SearchLimits, options: SearchOptions = {}): Promise<SearchResult> {
    return drive(this.prepare(limits, options), this.state, yieldNow);
  }

  searchSync(limits: SearchLimits, options: SearchOptions = {}): SearchResult {
    return driveSync(this.prepare(limits, options));
  }
}
