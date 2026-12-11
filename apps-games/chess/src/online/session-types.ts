import type { Signal } from "../state/signal";
import type { OnlineMatch } from "./match-state";
import type { ConnectionStatus } from "./net/connection";
import type { ChatPhrase } from "./wire";

export interface PendingMove {
  readonly clientMoveId: string;
  readonly uci: string;
  /** Number of moves in the match when it was sent. */
  readonly ply: number;
}

export type NoticeKind =
  | "illegal"
  | "stale"
  | "not-your-turn"
  | "ended"
  | "offline"
  | "chat-limit"
  | "error";

export interface SessionNotice {
  readonly id: number;
  readonly kind: NoticeKind;
}

export type SessionFatal = "not-a-player" | "not-found" | "unreachable";

export interface SessionState {
  readonly match: OnlineMatch | null;
  readonly link: ConnectionStatus | "idle";
  /** Whether the opponent has a live socket; null until the server says. */
  readonly opponentOnline: boolean | null;
  readonly pending: PendingMove | null;
  readonly fatal: SessionFatal | null;
  readonly notice: SessionNotice | null;
  /** Set once a rematch started: the match to move to. */
  readonly nextMatchId: string | null;
}

export interface OnlineSession {
  readonly state: Signal<SessionState>;
  start(): void;
  stop(): void;
  /** Re-sync after the app came back to the foreground or the network returned. */
  resume(): void;
  /** Sends a move optimistically; false when it is not your turn or one is already in flight. */
  play(uci: string): boolean;
  resign(): Promise<void>;
  abort(): Promise<void>;
  offerDraw(): Promise<void>;
  answerDraw(accept: boolean): Promise<void>;
  /** Offers a rematch, or accepts the opponent's offer. */
  rematch(): Promise<void>;
  chat(phrase: ChatPhrase): Promise<void>;
  clearNotice(): void;
}
