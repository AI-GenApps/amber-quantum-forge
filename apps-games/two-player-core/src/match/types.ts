import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel, LevelTable } from "../bot/types";
import type { MatchMode, MatchPhase, PerSeat, Seat } from "./seats";

/**
 * The GameCore contract. Every game in the pack implements it in pure TypeScript (no DOM, no
 * timers, no storage) and the match runner drives it. The same contract serves every archetype:
 *
 * - `kind: "turn"` (grid, card, dice, aim-and-shoot turns): the state only changes in `apply`.
 *   `actor` says whose turn it is; the runner rejects actions from the other seat.
 * - `kind: "realtime"` (reaction, tap races, physics): the runner calls `step` once per fixed
 *   step (60 Hz) and `apply` for each discrete input (a tap, a release, a new stick position).
 *   Held controls live in the state, written by `apply` and read by `step`.
 *
 * Everything is a function of the seed and the ordered inputs, so a match can be replayed.
 * The core never reads a clock: time is the number of `step` calls.
 *
 * @typeParam S the full game state, including anything hidden from a seat
 * @typeParam A the actions and inputs a seat can submit (a bot submits the same ones)
 * @typeParam V what one seat may see; also what that seat's bot reads
 */
export interface GameCore<S, A, V = S> {
  /** Stable id, `<number>-<slug>` such as `33-tic-tac-toe`. */
  readonly id: string;
  readonly kind: GameKind;
  /** Defaults for rounds and points; the player never edits them. */
  readonly match: Partial<MatchConfig>;
  /**
   * True for games with hidden information. In a friend match the shell then covers the screen
   * with the "pass the device" overlay each time the turn changes hands.
   */
  readonly passDevice?: boolean;
  /** The bot for this game, if it has one. Seat 2 plays it in a bot match. */
  readonly bot?: Bot<V, A | null>;
  /**
   * Fixed steps a turn-based bot waits before it moves, per level. Gives the player time to see
   * the board. Real-time bots ignore it (they are asked every step).
   */
  readonly botThinkTicks?: LevelTable<number>;

  /** A fresh round. `firstSeat` is the seat that moves first (it alternates between rounds). */
  init(context: InitContext): S;
  /** Who may act now: a seat, "both" (real-time or simultaneous), or null (nobody). */
  actor(state: S): Seat | "both" | null;
  /** Whether `seat` may submit `action` now. Illegal actions are dropped by the runner. */
  isLegal(state: S, seat: Seat, action: A): boolean;
  /** The next state after `seat` submits a legal `action`. Must not change `state`. */
  apply(state: S, seat: Seat, action: A, context: StepContext): S;
  /** Real-time only: advances the state by one fixed step (1/60 s). */
  step?(state: S, context: StepContext): S;
  /** Every legal action for `seat`, for turn-based bots and bot-vs-bot tests. Optional. */
  legalActions?(state: S, seat: Seat): readonly A[];
  /** The result of the round once it is decided, else null. */
  outcome(state: S): RoundOutcome | null;
  /** In-round standing for display (hit points, race position), if the game has one. */
  score?(state: S): PerSeat<number>;
  /** What `seat` is allowed to see. Hidden information must not appear here. */
  view(state: S, seat: Seat): V;
}

export type GameKind = "turn" | "realtime";

/** Game-specific settings chosen on the pre-game card (board size, track, and so on). */
export type GameOptions = Readonly<Record<string, unknown>>;

export interface InitContext {
  /** The round seed; the same seed gives the same round. */
  readonly seed: number;
  readonly options: GameOptions;
  /** Seeded generator owned by the runner. Draw from it only inside `init`, `apply` and `step`. */
  readonly rng: Rng;
  readonly firstSeat: Seat;
  readonly mode: MatchMode;
  /** The bot level in a bot match, else null. */
  readonly level: BotLevel | null;
  /** The round number in the match, from 1 (set by the runner; absent in standalone harness runs). */
  readonly round?: number;
}

export interface StepContext {
  readonly rng: Rng;
}

/** How a round ended. Points default to one for the winner and none for a draw. */
export interface RoundOutcome {
  readonly winner: Seat | "draw";
  /** Points to add this round, when it is not simply one for the winner. */
  readonly points?: Partial<PerSeat<number>>;
}

/** Rounds and points: how a match is scored and paced. All durations are fixed steps (60 per second). */
export interface MatchConfig {
  /** First seat to reach this many points wins the match. */
  readonly pointsToWin: number;
  /** The match ends after this many rounds even if nobody reached `pointsToWin`. */
  readonly maxRounds: number;
  /** Steps of "3, 2, 1" before each round. */
  readonly countdownTicks: number;
  /** Steps the round result stays on screen. */
  readonly roundEndTicks: number;
}

export interface MatchState {
  readonly phase: MatchPhase;
  readonly mode: MatchMode;
  readonly level: BotLevel | null;
  readonly config: MatchConfig;
  /** 1-based number of the current or just-finished round. */
  readonly round: number;
  readonly scores: PerSeat<number>;
  /** The seat that moves first in round 1 of this match; alternates on rematch. */
  readonly startSeat: Seat;
  /** The seat that moves first this round. */
  readonly firstSeat: Seat;
  /** Steps left in the countdown. */
  readonly countdown: number;
  /** Steps left on the round result screen. */
  readonly roundEnd: number;
  /** Steps played in the current round. */
  readonly playTicks: number;
  /** Result of the last finished round. */
  readonly lastOutcome: RoundOutcome | null;
  /** True once the last round of the match is decided; the match ends when its result screen ends. */
  readonly final: boolean;
  /** The match result, set in `match-end`. */
  readonly winner: Seat | "draw" | null;
  /** Completed matches before this one (rematch count). */
  readonly matches: number;
  readonly paused: boolean;
}

export type MatchEvent =
  | { readonly type: "start" }
  | { readonly type: "tick" }
  | { readonly type: "round-over"; readonly outcome: RoundOutcome }
  | { readonly type: "rematch" }
  | { readonly type: "quit" }
  | { readonly type: "pause" }
  | { readonly type: "resume" };
