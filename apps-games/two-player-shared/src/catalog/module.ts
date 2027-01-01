import type {
  GameCore,
  GameOptions,
  MatchMode,
  MatchPhase,
  PerSeat,
  Seat,
  Size,
} from "@web-games/two-player-core";
import type { ComponentType } from "preact";
import type { Feel } from "../feel";

/** What a game's view receives for one seat. The shell renders it once per seat. */
export interface SeatProps<V = unknown, A = unknown> {
  online?: boolean;
  seat: Seat;
  /** What this seat may see right now. */
  view: V;
  phase: MatchPhase;
  mode: MatchMode;
  /** True when a bot plays this seat: the region shows the game but takes no input. */
  isBot: boolean;
  /** Round scores in the match so far. */
  scores: PerSeat<number>;
  /** Sends an action to the game. Returns false when the rules refuse it. */
  submit(action: A): boolean;
  /** Size of the seat's region in pixels. */
  size: Size;
  feel: Feel;
  /** Read at render time; true when the player asked for, or the system prefers, less motion. */
  reducedMotion: boolean;
}

/** Optional layer drawn under both seats, not rotated (a shared arena, a table, a net). */
export interface TableProps<V = unknown> {
  views: PerSeat<V>;
  phase: MatchPhase;
  size: Size;
  reducedMotion: boolean;
}

/** A game as the shell sees it: the pure core plus its Preact view. */
export interface GameModule<S = unknown, A = unknown, V = unknown> {
  readonly FullTable?: ComponentType<FullTableProps<V, A>>;
  readonly countResult?: (view: V) => boolean;
  readonly core: GameCore<S, A, V>;
  /** Draws one seat's region upright; the shell turns seat 2's copy half a turn. */
  readonly Seat: ComponentType<SeatProps<V, A>>;
  readonly Table?: ComponentType<TableProps<V>>;
  /** Passed to `core.init`. */
  readonly options?: GameOptions;
}

/**
 * Wraps a game module so it fits a `GameEntry.load`. The state, action and view types are checked
 * where the module is written; the shell handles every game through the untyped `GameModule`.
 */
export const defineGame = <S, A, V>(module: GameModule<S, A, V>): GameModule =>
  module as unknown as GameModule;

export interface FullTableProps<V, A> {
  views: PerSeat<V>;
  submit: PerSeat<(action: A) => boolean>;
  feel: Feel;
  paused: boolean;
  phase: MatchPhase;
  onResume(): void;
  onRematch(): void;
  onHome(): void;
  exit: import("preact").ComponentChildren;
  mode: MatchMode;
  holdFor: Seat | null;
  /** Changes with every new match, including a rematch. */
  matchKey: number;
  reducedMotion: boolean;
  /** Countdown, pause and result panel for one seat. */
  overlay(seat: Seat): import("preact").ComponentChildren;
  /** The phone has been handed over. */
  onReady(): void;
}
