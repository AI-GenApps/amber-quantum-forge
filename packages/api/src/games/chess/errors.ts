import { randomUUID } from "node:crypto";
import type { ChessMatchWire } from "./contracts";
import { publicMatch } from "./public-event";

export type ChessErrorCode =
  | "chess_authentication_required"
  | "chess_forbidden_role"
  | "chess_invalid_request"
  | "chess_illegal_move"
  | "chess_stale_seq"
  | "chess_not_your_turn"
  | "chess_not_a_player"
  | "chess_match_not_found"
  | "chess_match_not_active"
  | "chess_room_not_found"
  | "chess_room_unavailable"
  | "chess_own_room"
  | "chess_ticket_not_found"
  | "chess_ticket_not_cancellable"
  | "chess_abort_not_allowed"
  | "chess_no_draw_offer"
  | "chess_draw_not_allowed"
  | "chess_timeout_not_reached"
  | "chess_rematch_not_available"
  | "chess_chat_limit"
  | "chess_active_match_limit"
  | "chess_room_limit"
  | "chess_rate_limited"
  | "chess_account_deletion_incomplete"
  | "already_submitted"
  | "generator_mismatch"
  | "invalid_username"
  | "username_taken"
  | "chess_unavailable";

export class ChessError extends Error {
  readonly diagnosticId = randomUUID();

  constructor(
    readonly status: 400 | 401 | 403 | 404 | 409 | 429 | 503,
    readonly code: ChessErrorCode,
    message: string,
    /** Extra response fields, e.g. the current match state on a stale move. */
    readonly extra: Record<string, unknown> = {},
  ) {
    super(message);
  }

  response(): { error: { code: ChessErrorCode; message: string; diagnosticId: string } } & Record<
    string,
    unknown
  > {
    const match = this.extra.match as ChessMatchWire | undefined;
    return {
      error: { code: this.code, message: this.message, diagnosticId: this.diagnosticId },
      ...this.extra,
      // The current state of a stale move or an ended match carries no uid, like every match read.
      ...(match ? { match: publicMatch(match) } : {}),
    };
  }
}
