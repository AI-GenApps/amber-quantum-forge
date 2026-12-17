import { randomUUID } from "node:crypto";
import type { LudoErrorResponse } from "./contracts";
import { LUDO_CONTRACT_VERSION } from "./contracts";

export type LudoErrorCode =
  | "ludo_invalid_command"
  | "ludo_match_not_found"
  | "ludo_forbidden_role"
  | "ludo_token_configuration_unavailable"
  | "ludo_invalid_environment"
  | "ludo_authentication_required"
  | "ludo_unavailable"
  | "ludo_wrong_turn"
  | "ludo_wrong_phase"
  | "ludo_illegal_move"
  | "ludo_idempotency_conflict"
  | "ludo_match_not_joinable"
  | "ludo_timeout_not_elapsed"
  | "ludo_ticket_not_found"
  | "ludo_ticket_forbidden"
  | "ludo_ticket_not_cancellable"
  | "ludo_ticket_conflict"
  | "ludo_room_not_found"
  | "ludo_room_expired"
  | "ludo_room_code_exhausted"
  | "ludo_room_forbidden"
  | "ludo_xp_claim_invalid"
  | "ludo_xp_daily_cap_exceeded"
  | "ludo_xp_claim_implausible"
  | "ludo_daily_reward_already_claimed"
  | "ludo_daily_reward_invalid"
  | "ludo_insufficient_balance"
  | "ludo_coin_tier_invalid"
  | "ludo_coin_tables_disabled"
  | "ludo_purchase_invalid"
  | "ludo_item_not_found"
  | "ludo_item_already_owned"
  | "ludo_revenuecat_unauthorized"
  | "ludo_revenuecat_invalid_payload"
  | "ludo_revenuecat_unknown_product"
  | "ludo_ad_signature_invalid"
  | "ludo_ad_callback_invalid"
  | "ludo_ad_daily_cap_reached"
  | "ludo_ad_not_configured"
  | "ludo_account_deletion_incomplete";

export class LudoError extends Error {
  readonly diagnosticId: string;

  constructor(
    readonly status: 400 | 401 | 403 | 404 | 409 | 422 | 429 | 503,
    readonly code: LudoErrorCode,
    message: string,
  ) {
    super(message);
    this.diagnosticId = randomUUID();
  }

  response(): LudoErrorResponse {
    return {
      contract_version: LUDO_CONTRACT_VERSION,
      error: { code: this.code, message: this.message, diagnostic_id: this.diagnosticId },
    };
  }
}

export function asLudoError(error: unknown): LudoError {
  if (error instanceof LudoError) return error;
  const wrapped = new LudoError(503, "ludo_unavailable", "Ludo service is unavailable");
  // The client only ever sees the opaque 503 + `diagnostic_id`; without this
  // line the real exception was lost (Vercel runtime logs were empty for a
  // 503 that took a day to root-cause). Log the cause server-side, keyed by
  // the same `diagnostic_id`. Only name/message/stack are logged - never the
  // request, headers or tokens.
  console.error(
    JSON.stringify({
      event: "ludo_unexpected_error",
      diagnostic_id: wrapped.diagnosticId,
      name: error instanceof Error ? error.name : typeof error,
      message: (error instanceof Error ? error.message : String(error)).slice(0, 500),
      stack: error instanceof Error ? error.stack?.split("\n").slice(0, 8).join("\n") : undefined,
    }),
  );
  return wrapped;
}

// ---------------------------------------------------------------------------
// Command-service rejection paths (task 18): a transactional command is
// rejected before any engine logic runs when the match does not exist, the
// caller does not hold a seat in it, it is not the caller's turn, the
// command does not fit the match's current phase, the requested move is not
// legal for the pending roll, or a repeated idempotency key is attached to a
// mismatched command. Every subclass below fixes the status/code so call
// sites only need to supply a message where one varies.
// ---------------------------------------------------------------------------

/** Base class for every `processCommand`/`createMatch`/`joinMatch` rejection. */
class LudoCommandError extends LudoError {}

export class LudoMatchNotFoundError extends LudoCommandError {
  constructor(matchId: string) {
    super(404, "ludo_match_not_found", `Ludo match not found: ${matchId}`);
  }
}

/** The caller's subject does not own a seat in this match. */
export class LudoForbiddenSeatError extends LudoCommandError {
  constructor(message = "The caller does not control a seat in this match") {
    super(403, "ludo_forbidden_role", message);
  }
}

/** The caller owns a seat, but it is not that seat's turn. */
export class LudoWrongTurnError extends LudoCommandError {
  constructor() {
    super(409, "ludo_wrong_turn", "It is not the caller's turn");
  }
}

/** The command does not apply to the match's current phase/status (e.g. rolling while awaiting a move). */
export class LudoWrongPhaseError extends LudoCommandError {
  constructor(message = "The command is not valid in the match's current phase") {
    super(409, "ludo_wrong_phase", message);
  }
}

/** `move_token` targeted a token id that is not among the current legal moves. */
export class LudoIllegalMoveError extends LudoCommandError {
  constructor(message = "The requested move is not legal for the current roll") {
    super(422, "ludo_illegal_move", message);
  }
}

/** A repeated idempotency key is attached to a command of a different type/payload. */
export class LudoIdempotencyConflictError extends LudoCommandError {
  constructor() {
    super(
      409,
      "ludo_idempotency_conflict",
      "The idempotency key is already attached to a different command",
    );
  }
}

/** `create_match`/`join_match` rejected: bad seat count, full match, already joined, or not waiting. */
export class LudoMatchNotJoinableError extends LudoCommandError {
  constructor(message: string) {
    super(409, "ludo_match_not_joinable", message);
  }
}

/**
 * `claim_timeout` rejected because `now` has not actually passed the
 * caller's own seat's `turn_deadline_at` yet — the lazy check that runs
 * ahead of every read/command (task 19) found nothing to apply.
 */
export class LudoTimeoutNotElapsedError extends LudoCommandError {
  constructor() {
    super(409, "ludo_timeout_not_elapsed", "The current turn has not yet timed out");
  }
}

// ---------------------------------------------------------------------------
// Matchmaking-ticket rejection paths (task 20).
// ---------------------------------------------------------------------------

export class LudoTicketNotFoundError extends LudoCommandError {
  constructor(ticketId: string) {
    super(404, "ludo_ticket_not_found", `Ludo matchmaking ticket not found: ${ticketId}`);
  }
}

/** The caller's subject does not own this ticket. */
export class LudoTicketForbiddenError extends LudoCommandError {
  constructor() {
    super(403, "ludo_ticket_forbidden", "The caller does not own this matchmaking ticket");
  }
}

/** `DELETE .../tickets/:ticketId` on a ticket that is no longer `searching`. */
export class LudoTicketNotCancellableError extends LudoCommandError {
  constructor() {
    super(409, "ludo_ticket_not_cancellable", "The ticket is no longer searching");
  }
}

/** Name of the partial unique index that allows one searching ticket per subject (migration 0018). */
const SEARCHING_SUBJECT_INDEX = "ludo_matchmaking_tickets_searching_subject_unique";

/** Whether `error` (or a cause) is a violation of that index. */
export function isSearchingSubjectViolation(error: unknown): boolean {
  for (let current: unknown = error, depth = 0; current && depth < 4; depth++) {
    const { code, constraint_name, constraint } = current as Record<string, unknown>;
    if (code === "23505" && (constraint_name ?? constraint) === SEARCHING_SUBJECT_INDEX) {
      return true;
    }
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

/**
 * A second `searching` ticket for the same subject was created at the same moment as another one
 * (the database allows one per subject). The client retries or polls its existing ticket.
 */
export class LudoTicketConflictError extends LudoCommandError {
  constructor() {
    super(
      409,
      "ludo_ticket_conflict",
      "The player already has a ticket searching; cancel it before searching again",
    );
  }
}

// ---------------------------------------------------------------------------
// Private-room rejection paths (task 21).
// ---------------------------------------------------------------------------

export class LudoRoomNotFoundError extends LudoCommandError {
  constructor(roomCode: string) {
    super(404, "ludo_room_not_found", `Ludo room not found: ${roomCode}`);
  }
}

/** `POST .../rooms/:roomCode/join` on a room that expired before it filled. */
export class LudoRoomExpiredError extends LudoCommandError {
  constructor(roomCode: string) {
    super(409, "ludo_room_expired", `Ludo room has expired: ${roomCode}`);
  }
}

/** Room-code generation could not find a non-colliding code within its retry budget (practically unreachable). */
export class LudoRoomCodeExhaustedError extends LudoCommandError {
  constructor() {
    super(503, "ludo_room_code_exhausted", "Could not generate a unique room code");
  }
}

/** `GET .../rooms/:roomCode` (task 26) by a caller who isn't the room's owner. */
export class LudoRoomForbiddenError extends LudoCommandError {
  constructor() {
    super(403, "ludo_room_forbidden", "The caller does not own this room");
  }
}

// ---------------------------------------------------------------------------
// Wallet/progression rejection paths (task 26b).
// ---------------------------------------------------------------------------

/** `POST .../xp/claim` with a malformed body (missing/non-positive `xp_delta`,
 * missing `claim_id`, or a negative `elapsed_ms`/`matches_completed`). */
export class LudoXpClaimInvalidError extends LudoCommandError {
  constructor(
    message = "A valid xp_delta, claim_id, elapsed_ms and matches_completed are required",
  ) {
    super(422, "ludo_xp_claim_invalid", message);
  }
}

/** The claim's `xp_delta`, added to what the subject already claimed today
 * (UTC), would exceed `LudoXpConfig.offlineDailyXpCap`. Rejected outright —
 * never clamped — per task 26b's Context. */
export class LudoXpDailyCapExceededError extends LudoCommandError {
  constructor() {
    super(429, "ludo_xp_daily_cap_exceeded", "The subject's daily XP claim cap has been reached");
  }
}

/** The claim's `xp_delta`/`matches_completed`/`elapsed_ms` combination
 * could not plausibly have been earned by legitimate play (e.g. more XP
 * than `matches_completed * matchWinXp`, or more matches than
 * `elapsed_ms` could fit at a generous minimum match duration). */
export class LudoXpClaimImplausibleError extends LudoCommandError {
  constructor(message: string) {
    super(422, "ludo_xp_claim_implausible", message);
  }
}

/** `POST .../daily-reward/claim` called again for a subject that already
 * claimed today (UTC). */
export class LudoDailyRewardAlreadyClaimedError extends LudoCommandError {
  constructor() {
    super(
      409,
      "ludo_daily_reward_already_claimed",
      "The daily reward has already been claimed today",
    );
  }
}

// ---------------------------------------------------------------------------
// Coin-stake table rejection paths (task 26c).
// ---------------------------------------------------------------------------

/** `createMatch`/`joinMatch` for a coin-stake table rejected because the
 * subject's coin balance is below the tier's entry fee. Checked (and, for
 * `joinMatch`, debited) before the match is created/the seat is filled, so
 * a rejected caller never leaves behind an escrow row or a partial debit. */
export class LudoInsufficientBalanceError extends LudoCommandError {
  constructor() {
    super(
      422,
      "ludo_insufficient_balance",
      "The subject's coin balance is insufficient for this table's entry fee",
    );
  }
}

/** `createMatch` requested a `coinTier` that is not a known coin-table tier
 * in the active economy config. */
export class LudoCoinTierInvalidError extends LudoCommandError {
  constructor(tier: string) {
    super(422, "ludo_coin_tier_invalid", `Unknown coin table tier: ${tier}`);
  }
}

/** A request would stake coins on a match (coin-tier room, matchmaking
 * ticket, or entry-fee debit) while the `coinTablesEnabled` feature flag in
 * the economy config is off. Nothing is created or debited. Free play is
 * unaffected: retry without `coin_tier`. */
export class LudoCoinTablesDisabledError extends LudoCommandError {
  constructor() {
    super(
      403,
      "ludo_coin_tables_disabled",
      "Coin tables are not available; play a free match instead",
    );
  }
}

// ---------------------------------------------------------------------------
// RevenueCat webhook/sync rejection paths (task 26d).
// ---------------------------------------------------------------------------

/** The webhook's `Authorization` header did not match the configured
 * shared secret (or no secret is configured — an unconfigured secret must
 * never be treated as "any header passes"). */
export class LudoRevenueCatUnauthorizedError extends LudoCommandError {
  constructor() {
    super(401, "ludo_revenuecat_unauthorized", "The RevenueCat webhook Authorization is invalid");
  }
}

/** The webhook body is missing `event.id`/`event.type`/`event.app_user_id`/
 * `event.product_id`, or is not valid JSON. */
export class LudoRevenueCatInvalidPayloadError extends LudoCommandError {
  constructor(message = "The RevenueCat webhook payload is malformed") {
    super(422, "ludo_revenuecat_invalid_payload", message);
  }
}

/** The webhook's `product_id` is not in `iap-catalog.ts`'s mapping —
 * rejected loudly rather than silently ignored, per task 26d's Context. */
export class LudoRevenueCatUnknownProductError extends LudoCommandError {
  constructor(productId: string) {
    super(422, "ludo_revenuecat_unknown_product", `Unknown RevenueCat product id: ${productId}`);
  }
}

// ---------------------------------------------------------------------------
// Store purchase rejection paths (task 26g).
// ---------------------------------------------------------------------------

/** `POST .../inventory/purchase` with a malformed body, or a currency the
 * item is not priced in (e.g. coins for a diamond-only board theme, or any
 * price for a free default item). */
export class LudoPurchaseInvalidError extends LudoCommandError {
  constructor(message = "A valid item_id, currency and idempotency_key are required") {
    super(422, "ludo_purchase_invalid", message);
  }
}

/** `POST .../inventory/purchase` for an item id absent from the economy
 * config's theme catalog. */
export class LudoItemNotFoundError extends LudoCommandError {
  constructor(itemId: string) {
    super(404, "ludo_item_not_found", `Unknown store item: ${itemId}`);
  }
}

/** `POST .../inventory/purchase` for an item the subject already owns,
 * under a fresh idempotency key. Nothing is debited. */
export class LudoItemAlreadyOwnedError extends LudoCommandError {
  constructor(itemId: string) {
    super(409, "ludo_item_already_owned", `Store item already owned: ${itemId}`);
  }
}

// ---------------------------------------------------------------------------
// Rewarded-ad SSV callback rejection paths (task 26h).
// ---------------------------------------------------------------------------

/** The AdMob SSV callback's signature is missing, malformed, signed by an
 * unknown key, or does not verify over the query string. Nothing is credited. */
export class LudoAdSignatureInvalidError extends LudoCommandError {
  constructor() {
    super(403, "ludo_ad_signature_invalid", "The AdMob SSV callback signature is invalid");
  }
}

/** The signed callback is valid but lacks a `transaction_id`/`user_id`, or
 * names a reward type or ad unit this app does not grant. */
export class LudoAdCallbackInvalidError extends LudoCommandError {
  constructor(message = "The AdMob SSV callback is missing required fields") {
    super(422, "ludo_ad_callback_invalid", message);
  }
}

/** The subject already claimed the day's cap of rewarded ads of this type
 * (5 coin ads / 2 diamond ads). Nothing is credited. */
export class LudoAdDailyCapReachedError extends LudoCommandError {
  constructor() {
    super(429, "ludo_ad_daily_cap_reached", "The daily rewarded ad limit has been reached");
  }
}

/** Production has no AdMob ad unit ids configured, so a callback's reward
 * type cannot be derived from a trusted source. */
export class LudoAdNotConfiguredError extends LudoCommandError {
  constructor() {
    super(503, "ludo_ad_not_configured", "Rewarded ad units are not configured");
  }
}
