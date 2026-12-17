/// The slice of the server wire contract the client uses. Mirrors
/// `packages/api/src/games/chess/contracts.ts` and `realtime/protocol.ts` (documented in
/// docs-internal/architecture/chess-online.md); the client never imports server code.

export type WireColor = "white" | "black";
export type WireResult = "1-0" | "0-1" | "1/2-1/2";
export type WireStatus = "active" | "finished" | "aborted";

export type WireEndReason =
  | "checkmate"
  | "stalemate"
  | "insufficient_material"
  | "fifty_move"
  | "threefold"
  | "resign"
  | "timeout"
  | "timeout_vs_insufficient"
  | "draw_agreement"
  | "aborted"
  | "first_move_timeout"
  | "abandoned";

export interface WireTimeControl {
  /** 0 means untimed. */
  readonly baseSeconds: number;
  readonly incrementSeconds: number;
}

export const CHAT_PHRASES = [
  "good_luck",
  "good_game",
  "well_played",
  "nice_move",
  "thanks",
  "oops",
  "hurry_up",
  "take_your_time",
  "rematch_please",
  "sorry_connection",
] as const;
export type ChatPhrase = (typeof CHAT_PHRASES)[number];

/** How the player signed in, as the server read it from the session's provider. */
export type AccountKind = "guest" | "apple" | "google" | "other";

export interface WireProfile {
  readonly uid: string;
  readonly nickname: string;
  readonly rating: number;
  readonly games: number;
  readonly provisional: boolean;
  /** Absent from servers that predate accounts: such a profile is a guest. */
  readonly account?: { readonly kind: AccountKind };
}

/** A seat as the server shows it: no uid (neither a co-player's Firebase uid nor a bot seat's). */
export interface WirePlayer {
  readonly nickname: string;
  readonly rating: number;
}

export interface WireMatch {
  readonly id: string;
  readonly seq: number;
  readonly status: WireStatus;
  readonly result: WireResult | null;
  readonly reason: WireEndReason | null;
  readonly rated: boolean;
  readonly origin: "quickmatch" | "room" | "rematch";
  readonly timeControl: WireTimeControl;
  readonly white: WirePlayer;
  readonly black: WirePlayer;
  readonly yourColor: WireColor | null;
  readonly turn: WireColor;
  readonly fen: string;
  readonly moves: readonly string[];
  readonly pgn: string;
  readonly clock: {
    readonly whiteMs: number;
    readonly blackMs: number;
    readonly running: boolean;
    readonly turnStartedAt: string;
    readonly deadlineAt: string | null;
    readonly serverNow: string;
  };
  readonly drawOfferBy: WireColor | null;
  readonly rematch: { readonly offeredBy: WireColor | null; readonly matchId: string | null };
  readonly ratingChange: { readonly white: number; readonly black: number } | null;
}

export interface WireRoom {
  readonly code: string;
  readonly status: "open" | "matched" | "cancelled" | "expired";
  readonly host: { readonly uid: string; readonly nickname: string };
  readonly timeControl: WireTimeControl;
  readonly rated: boolean;
  readonly matchId: string | null;
  readonly expiresAt: string;
  readonly invite: { readonly code: string; readonly url: string | null };
}

export interface WireTicket {
  readonly id: string;
  readonly status: "waiting" | "matched" | "cancelled" | "expired";
  readonly matchId: string | null;
  readonly timeControl: WireTimeControl;
  readonly rated: boolean;
  readonly rating: number;
  readonly window: number;
  readonly expiresAt: string;
}

type WireEventType =
  | "started"
  | "move"
  | "ended"
  | "draw_offered"
  | "draw_declined"
  | "rematch_offered"
  | "rematch_accepted"
  | "chat";

export interface WireEvent {
  readonly matchId: string;
  readonly seq: number;
  readonly type: WireEventType;
  readonly actorUid: string | null;
  readonly clientId: string | null;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly createdAt: string;
}

/** Frames the server sends over the socket. */
export type ServerFrame =
  | {
      readonly t: "snapshot";
      readonly matchId: string;
      readonly seq: number;
      readonly match: WireMatch;
      readonly fanout: "redis" | "local";
      readonly pollMs: number;
    }
  | (WireEvent & { readonly t: "event"; readonly replay?: true })
  | {
      readonly t: "clock";
      readonly matchId: string;
      readonly whiteMs: number;
      readonly blackMs: number;
      readonly turn: WireColor;
      readonly running: boolean;
      readonly turnStartedAt: number;
      readonly deadlineAt: number | null;
      readonly serverNow: number;
    }
  | {
      readonly t: "presence";
      readonly matchId: string;
      readonly white: boolean;
      readonly black: boolean;
    }
  | {
      readonly t: "error";
      readonly ref?: string;
      readonly code: string;
      readonly message: string;
      readonly status: number;
      readonly match?: WireMatch;
    }
  | {
      readonly t: "ack";
      readonly ref?: string;
      readonly duplicate?: boolean;
      readonly matchId?: string;
    }
  | { readonly t: "pong"; readonly nonce?: string; readonly serverNow: number };

export const PROTOCOL_VERSION = 1;
export const WS_SUBPROTOCOL = "chess.v1";
export const WS_BEARER_PREFIX = "bearer.";
/** Close codes after which reconnecting is pointless (bad frame, unauthorised, not a player, no match). */
export const FATAL_CLOSE_CODES: readonly number[] = [4400, 4401, 4403, 4404];
export const RECYCLE_CLOSE_CODE = 4000;
