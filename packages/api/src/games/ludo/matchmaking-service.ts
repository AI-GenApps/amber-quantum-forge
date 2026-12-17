/// Random matchmaking with bot-fill (task 20): FIFO ticket matching plus a
/// bot-fill sweep for a ticket that has been `searching` too long, layered
/// on top of `LudoStore` (task 16's `ludo_matchmaking_tickets` table) and
/// task 18's `createMatch`/`joinMatch`.
///
/// `createTicket`/`cancelTicket` are simple per-ticket transactions.
/// `sweepMatchmaking` is the FIFO-scan-and-match sweeper, invoked from the
/// same Cron cadence as task 19's timeout sweeper (see `cron-routes.ts`):
/// for each `(mode, seatTarget)` group of `searching` tickets, oldest
/// first, it forms as many full-size matches as it can, then — if the
/// group's oldest remaining ticket has been searching longer than
/// `LUDO_MATCHMAKING_BOT_FILL_SECONDS` — fills the remaining seats with
/// bot players and starts the match immediately.
import { createHash, randomUUID } from "node:crypto";
import { ludoBotFillDecision, ludoBotFillPolicy } from "./bot-fill-policy";
import { LUDO_BOT_SUBJECT_PREFIX } from "./bot-mover";
import { assertCoinTablesEnabled } from "./coin-stake";
import type { LudoEnvironment, LudoMatchmakingTicket, LudoMode } from "./contracts";
import { getEconomyConfig, type LudoCoinTableTier, type LudoEconomyConfig } from "./economy-config";
import {
  LudoCoinTablesDisabledError,
  LudoIdempotencyConflictError,
  LudoInsufficientBalanceError,
  LudoTicketConflictError,
  LudoTicketForbiddenError,
  LudoTicketNotCancellableError,
  LudoTicketNotFoundError,
} from "./errors";
import { createMatch, joinMatch, type LudoServiceDependencies } from "./service";
import {
  LUDO_SEARCHING_TICKETS_SCOPE,
  type LudoMatchmakingTicketRow,
  type LudoStore,
  ludoTicketScope,
} from "./store";

/** How long a ticket may search before it expires (enforced on read, in the sweep and by its deadline). */
export const LUDO_MATCHMAKING_TICKET_TTL_MS = 30 * 60 * 1000;

/** Bounds how many `searching` tickets a single sweep invocation examines. */
export const LUDO_MATCHMAKING_SWEEP_LIMIT = 200;

/** Default bot difficulty assigned to a bot-filled seat, per the task's Context/Decisions. */
const DEFAULT_BOT_DIFFICULTY = "medium";

export interface CreateTicketInput {
  subject: string;
  mode: LudoMode;
  seatTarget: number;
  idempotencyKey: string;
  /** Coin-stake table tier (task 26c). Omitted for a free-play ticket. A
   * coin-stake ticket is only ever FIFO-matched against other tickets of
   * the same `(mode, seatTarget, coinTier)` — see `sweepMatchmaking`'s
   * grouping — and is never bot-filled (a bot cannot pay an entry fee). */
  coinTier?: LudoCoinTableTier;
}

export interface CreateTicketResult {
  ticket: LudoMatchmakingTicket;
  idempotent: boolean;
}

function toContractTicket(row: LudoMatchmakingTicketRow): LudoMatchmakingTicket {
  return {
    ticketId: row.ticketId,
    environment: row.environment,
    subject: row.subject,
    mode: row.mode,
    seatTarget: row.seatTarget,
    status: row.status,
    matchedMatchId: row.matchedMatchId,
    coinTier: row.coinTier,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
  };
}

function isOverdueSearching(
  ticket: Pick<LudoMatchmakingTicket, "status" | "expiresAt">,
  nowMs: number,
) {
  return ticket.status === "searching" && Date.parse(ticket.expiresAt) <= nowMs;
}

function computeTicketExpiry(nowIso: string): string {
  return new Date(Date.parse(nowIso) + LUDO_MATCHMAKING_TICKET_TTL_MS).toISOString();
}

/**
 * The ticket id a `(subject, idempotencyKey)` pair always maps to, shaped
 * like a UUID. `ludo_matchmaking_tickets` has no idempotency-key column, so
 * the key is folded into the primary key instead: a retried create finds
 * its own ticket by id whatever that ticket's status is now.
 */
export function ticketIdForIdempotencyKey(subject: string, idempotencyKey: string): string {
  const hex = createHash("sha256")
    .update(`ludo-ticket\u0000${subject}\u0000${idempotencyKey}`)
    .digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/**
 * Submits a ticket into the matchmaking pool. Idempotent two ways:
 *
 * - By idempotency key: the ticket id is derived from `(subject,
 *   idempotencyKey)`, so a retry returns the original ticket in whatever
 *   status it has reached. This matters because the create request itself
 *   can pair the ticket (`sweepMatchmakingNow`) and run past the client's
 *   timeout; before this, the retry found no `searching` ticket and queued
 *   a second one, and the client then polled that orphan forever while the
 *   first ticket's match started without it (ludo-e2e r4 S11: matches
 *   57165ab3 and 2265c35c, orphans ff10033f and b7c0902c).
 * - By subject: a subject that already has a `searching` ticket for the
 *   same `(mode, seatTarget, coinTier)` gets that ticket back unchanged, so
 *   one subject is never queued twice for the same search. A `searching`
 *   ticket for a different search is cancelled in the same transaction
 *   (epic 33: at most one searching ticket per subject).
 */
export async function createTicket(
  store: LudoStore,
  environment: LudoEnvironment,
  input: CreateTicketInput,
  options: { economyConfig?: LudoEconomyConfig } = {},
): Promise<CreateTicketResult> {
  // A coin-tier ticket can only ever end in an entry-fee debit, so it is
  // refused up front while coin tables are flagged off (free tickets are
  // untouched).
  if (input.coinTier) assertCoinTablesEnabled(options.economyConfig);
  const ticketId = ticketIdForIdempotencyKey(input.subject, input.idempotencyKey);
  try {
    const result = await createTicketOnce(store, environment, input, ticketId);
    // A replay of a ticket that outlived its expiry reports it expired rather than searching
    // (under the matchmaking lock, see `expireTicket`).
    if (result.idempotent && isOverdueSearching(result.ticket, Date.now())) {
      const expired = await expireTicket(store, environment, result.ticket.ticketId);
      if (expired) return { ticket: toContractTicket(expired), idempotent: true };
    }
    return result;
  } catch (cause) {
    if (!(cause instanceof LudoTicketConflictError)) throw cause;
    // A concurrent create of the same player won the unique index (at most one searching ticket
    // per player). When it is the same search, that ticket is the answer; a different search
    // keeps the 409, so the client cancels the other one first.
    const winner = await findSearchingTicket(store, environment, input);
    if (winner) return { ticket: toContractTicket(winner), idempotent: true };
    throw cause;
  }
}

async function findSearchingTicket(
  store: LudoStore,
  environment: LudoEnvironment,
  input: CreateTicketInput,
): Promise<LudoMatchmakingTicketRow | null> {
  return store.read(
    environment,
    async (state) =>
      state.matchmakingTickets.find(
        (t) =>
          t.subject === input.subject &&
          t.status === "searching" &&
          t.mode === input.mode &&
          t.seatTarget === input.seatTarget &&
          (t.coinTier ?? undefined) === input.coinTier,
      ) ?? null,
    ludoTicketScope([], [input.subject]),
  );
}

function createTicketOnce(
  store: LudoStore,
  environment: LudoEnvironment,
  input: CreateTicketInput,
  ticketId: string,
): Promise<CreateTicketResult> {
  return store.transact(
    environment,
    async (state) => {
      const nowMs = Date.now();
      const replay = state.matchmakingTickets.find(
        (t) => t.ticketId === ticketId && t.subject === input.subject,
      );
      if (replay) {
        // Same key, different search: the key belongs to another request.
        if (
          replay.mode !== input.mode ||
          replay.seatTarget !== input.seatTarget ||
          (replay.coinTier ?? undefined) !== input.coinTier
        ) {
          throw new LudoIdempotencyConflictError();
        }
        return { ticket: toContractTicket(replay), idempotent: true };
      }

      // A searching ticket past its expiry is not an answer: it is ended below and a fresh one
      // is created, so a new search never gets back a ticket the next poll would expire.
      const existing = state.matchmakingTickets.find(
        (t) =>
          t.subject === input.subject &&
          t.status === "searching" &&
          Date.parse(t.expiresAt) > nowMs &&
          t.mode === input.mode &&
          t.seatTarget === input.seatTarget &&
          (t.coinTier ?? undefined) === input.coinTier,
      );
      if (existing) return { ticket: toContractTicket(existing), idempotent: true };

      // One searching ticket per subject (a unique index enforces it): a new search for another
      // mode, seat count or coin tier supersedes the player's older one, exactly as if the player
      // had cancelled it first. This covers a lost cancel request followed by a different pick.
      // Nothing is refunded because a searching ticket holds no stake.
      for (const other of state.matchmakingTickets) {
        if (other.subject === input.subject && other.status === "searching") {
          other.status = Date.parse(other.expiresAt) <= nowMs ? "expired" : "cancelled";
        }
      }

      const now = new Date(nowMs).toISOString();
      const row: LudoMatchmakingTicketRow = {
        ticketId,
        environment,
        subject: input.subject,
        mode: input.mode,
        seatTarget: input.seatTarget,
        status: "searching",
        matchedMatchId: null,
        coinTier: input.coinTier ?? null,
        createdAt: now,
        expiresAt: computeTicketExpiry(now),
      };
      state.matchmakingTickets.push(row);
      return { ticket: toContractTicket(row), idempotent: false };
    },
    // Only this player's tickets: the replay by id and the one-searching-ticket check.
    ludoTicketScope([ticketId], [input.subject]),
  );
}

/**
 * Reads a ticket's current status for the owning subject (task 26's
 * matchmaking-search client poll — this is the only way the client learns
 * a ticket transitioned to `matched`, since `POST .../tickets`'s own
 * idempotent-replay lookup only ever finds a still-`searching` ticket, per
 * this function's docstring above).
 */
export async function getTicket(
  store: LudoStore,
  environment: LudoEnvironment,
  subject: string,
  ticketId: string,
  nowMs: number = Date.now(),
): Promise<{ ticket: LudoMatchmakingTicket }> {
  // Only this ticket is loaded: a poll never reads the environment.
  const row = await store.read(
    environment,
    async (state) => {
      const found = state.matchmakingTickets.find((t) => t.ticketId === ticketId);
      if (!found) throw new LudoTicketNotFoundError(ticketId);
      if (found.subject !== subject) throw new LudoTicketForbiddenError();
      return found;
    },
    ludoTicketScope([ticketId]),
  );
  return { ticket: await enforceExpiryOnRead(store, environment, row, nowMs) };
}

/**
 * Every ticket read goes through here: a `searching` ticket past its expiry is ended under the
 * matchmaking lock (unless a sweep is seating it right now, in which case the sweep resolves it)
 * and reported as it stands afterwards, so no read path reports an overdue ticket as searching.
 */
async function enforceExpiryOnRead(
  store: LudoStore,
  environment: LudoEnvironment,
  row: LudoMatchmakingTicketRow,
  nowMs: number,
): Promise<LudoMatchmakingTicket> {
  if (!isOverdueSearching(row, nowMs)) return toContractTicket(row);
  const expired = await expireTicket(store, environment, row.ticketId, nowMs);
  return toContractTicket(expired ?? { ...row, status: "expired" });
}

/**
 * Marks a `searching` ticket that is past its expiry `expired` (the `ticket_expired` telemetry
 * and the deadline clear follow from the row change). Returns the ticket as it stands, or `null`
 * when it no longer exists. A ticket that is not searching, or not yet due, is left unchanged.
 *
 * Runs under the matchmaking lock, the same one a sweep holds while it seats players and only
 * then marks their tickets matched: expiring outside it could end a ticket whose player was
 * just seated, leaving them in a live match their client never opens. When a sweep holds the
 * lock the ticket is left as it is (the sweep is resolving it: it pairs it or expires it).
 */
export async function expireTicket(
  store: LudoStore,
  environment: LudoEnvironment,
  ticketId: string,
  nowMs: number = Date.now(),
): Promise<LudoMatchmakingTicketRow | null> {
  const locked = await store.tryWithLock(environment, LUDO_MATCHMAKING_LOCK, () =>
    store.transact(
      environment,
      async (state) => {
        const row = state.matchmakingTickets.find((t) => t.ticketId === ticketId);
        if (!row) return null;
        if (row.status === "searching" && Date.parse(row.expiresAt) <= nowMs) {
          row.status = "expired";
        }
        return { ...row };
      },
      ludoTicketScope([ticketId]),
    ),
  );
  if (locked.acquired) return locked.value;
  return store.read(
    environment,
    async (state) => {
      const row = state.matchmakingTickets.find((t) => t.ticketId === ticketId);
      return row ? { ...row } : null;
    },
    ludoTicketScope([ticketId]),
  );
}

/**
 * Finds the ticket a `POST .../matchmaking/tickets` with `idempotencyKey`
 * created for `subject`, whatever its status, without creating one. The
 * client uses it when a create's response was lost (a timeout) and the user
 * then cancels: it learns the ticket id so it can cancel that ticket, or
 * adopt its match if the server already paired it. The id derivation stays
 * server-side and the subject comes from the caller's game token, so the
 * lookup can only ever reach the caller's own ticket. A key whose create
 * never landed is `ludo_ticket_not_found` (404).
 */
export async function getTicketByIdempotencyKey(
  store: LudoStore,
  environment: LudoEnvironment,
  subject: string,
  idempotencyKey: string,
): Promise<{ ticket: LudoMatchmakingTicket }> {
  const ticketId = ticketIdForIdempotencyKey(subject, idempotencyKey);
  const row = await store.read(
    environment,
    async (state) => {
      const found = state.matchmakingTickets.find(
        (t) => t.ticketId === ticketId && t.subject === subject,
      );
      if (!found) throw new LudoTicketNotFoundError(ticketId);
      return found;
    },
    ludoTicketScope([ticketId]),
  );
  return { ticket: await enforceExpiryOnRead(store, environment, row, Date.now()) };
}

/**
 * Cancels a `searching` ticket owned by `subject`. When a concurrent sweep matched the ticket
 * first, the store keeps the `matched` row and adopts it into the row this operation holds. The
 * cancel then lost the race, so it answers 409 `ludo_ticket_not_cancellable`: clients (including
 * already-shipped ones) re-read the ticket on that error and open the match it landed in, instead
 * of treating a 200 as "cancelled" while seated in a live match.
 */
export async function cancelTicket(
  store: LudoStore,
  environment: LudoEnvironment,
  subject: string,
  ticketId: string,
): Promise<{ ticket: LudoMatchmakingTicket }> {
  const row = await store.transact(
    environment,
    async (state) => {
      const found = state.matchmakingTickets.find((t) => t.ticketId === ticketId);
      if (!found) throw new LudoTicketNotFoundError(ticketId);
      if (found.subject !== subject) throw new LudoTicketForbiddenError();
      if (found.status !== "searching") throw new LudoTicketNotCancellableError();
      found.status = "cancelled";
      return found;
    },
    ludoTicketScope([ticketId]),
  );
  // Read after the transaction: the store may have reconciled `row` with a concurrent transition.
  if (row.status !== "cancelled") throw new LudoTicketNotCancellableError();
  return { ticket: toContractTicket(row) };
}

export interface SweepMatchmakingResult {
  /** Number of matches formed purely from FIFO-matched human tickets. */
  matched: number;
  /** Number of matches started by filling a stalled group's remaining seats with bots. */
  botFilled: number;
  /** Number of tickets that outlived their expiry and ended (only present when any did). */
  expired?: number;
  /** Number of match-forming attempts that threw (ludo-e2e LOG2). Each is
   * logged and skipped so it never blocks the rest of the sweep. */
  failed: number;
  /** Set when another sweep of this environment held the matchmaking lock,
   * so this call did nothing. */
  skipped?: true;
}

/** Name of the per-environment lock every matchmaking sweep (Cron and
 * request-triggered) runs under: two overlapping sweeps would otherwise
 * both read the same `searching` tickets and form two matches from them,
 * debiting coin-tier entry fees twice (each match gets a fresh match id,
 * so the per-match debit idempotency key does not dedupe them). */
export const LUDO_MATCHMAKING_LOCK = "ludo-mm";

/** The `(mode, seatTarget, coinTier)` group a sweep can be scoped to. */
export interface MatchmakingGroup {
  mode: LudoMode;
  seatTarget: number;
  coinTier: LudoCoinTableTier | null;
}

function groupKeyOf(group: MatchmakingGroup): string {
  return `${group.mode}\u0000${group.seatTarget}\u0000${group.coinTier ?? ""}`;
}

/** Thrown by `formMatch` to say which ticket's create/join step failed, so
 * `sweepMatchmaking` can retire that ticket when the cause is a balance it
 * can never cover. Internal only — never escapes `sweepMatchmaking`. */
class FormMatchStepError extends Error {
  constructor(
    readonly ticketId: string,
    override readonly cause: unknown,
  ) {
    super(cause instanceof Error ? cause.message : String(cause));
    this.name = "FormMatchStepError";
  }
}

async function forTicket<T>(ticketId: string, operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (cause) {
    throw new FormMatchStepError(ticketId, cause);
  }
}

/**
 * Forms one match from `humanTickets` (whose subjects fill the first
 * seats, in FIFO order) plus `botsNeeded` synthetic bot seats, via task
 * 18's `createMatch`/`joinMatch` — passing `matchOrigin: "matchmaking"` —
 * then marks every matched ticket row `matched` with `matchedMatchId` set.
 * `humanTickets.length + botsNeeded` must equal `humanTickets[0].seatTarget`
 * exactly, so the match's roster fills completely and transitions
 * `waiting` -> `active` as its very last join.
 */
async function formMatch(
  store: LudoStore,
  environment: LudoEnvironment,
  humanTickets: readonly LudoMatchmakingTicketRow[],
  botsNeeded: number,
  dependencies: LudoServiceDependencies = {},
  /** How long the oldest ticket waited, recorded with each `bot_filled` event. */
  waitedMs?: number,
): Promise<string> {
  const [first, ...rest] = humanTickets;
  const seats = first.seatTarget;
  const created = await forTicket(first.ticketId, () =>
    createMatch(
      store,
      environment,
      {
        subject: first.subject,
        mode: first.mode,
        seats,
        idempotencyKey: `matchmaking:${first.ticketId}`,
        coinTier: first.coinTier ?? undefined,
      },
      "matchmaking",
      dependencies,
    ),
  );
  const matchId = created.matchState.matchId;

  for (const ticket of rest) {
    await forTicket(ticket.ticketId, () =>
      joinMatch(
        store,
        environment,
        {
          subject: ticket.subject,
          matchId,
          idempotencyKey: `matchmaking:${ticket.ticketId}`,
        },
        dependencies,
      ),
    );
  }
  for (let i = 0; i < botsNeeded; i++) {
    await joinMatch(
      store,
      environment,
      {
        subject: `${LUDO_BOT_SUBJECT_PREFIX}${randomUUID()}`,
        matchId,
        idempotencyKey: `matchmaking-bot-fill:${matchId}:${i}`,
        bot: { difficulty: DEFAULT_BOT_DIFFICULTY, waitedMs },
      },
      dependencies,
    );
  }

  await store.transact(
    environment,
    async (state) => {
      const matchedIds = new Set(humanTickets.map((t) => t.ticketId));
      for (const row of state.matchmakingTickets) {
        // Never overwrite a ticket another writer already resolved (matched
        // into a different match, cancelled, expired): only a still-searching
        // ticket is attached to this match.
        if (matchedIds.has(row.ticketId) && row.status === "searching") {
          row.status = "matched";
          row.matchedMatchId = matchId;
        }
      }
    },
    ludoTicketScope(humanTickets.map((t) => t.ticketId)),
  );

  return matchId;
}

/**
 * Sweeps one environment's `searching` tickets: FIFO-matches full groups,
 * then bot-fills the oldest remaining group past the bot-fill window.
 * Bounded to `LUDO_MATCHMAKING_SWEEP_LIMIT` tickets examined per call,
 * matching `sweepTimeouts`'s bounded-cursor convention.
 */
export async function sweepMatchmaking(
  store: LudoStore,
  environment: LudoEnvironment,
  limit: number = LUDO_MATCHMAKING_SWEEP_LIMIT,
  dependencies: LudoServiceDependencies = {},
  group?: MatchmakingGroup,
): Promise<SweepMatchmakingResult> {
  const locked = await store.tryWithLock(environment, LUDO_MATCHMAKING_LOCK, () =>
    sweepMatchmakingLocked(store, environment, limit, dependencies, group),
  );
  return locked.acquired ? locked.value : { matched: 0, botFilled: 0, failed: 0, skipped: true };
}

async function sweepMatchmakingLocked(
  store: LudoStore,
  environment: LudoEnvironment,
  limit: number,
  dependencies: LudoServiceDependencies,
  group: MatchmakingGroup | undefined,
): Promise<SweepMatchmakingResult> {
  const nowMs = Date.now();
  const botFillPolicy = ludoBotFillPolicy();
  const onlyGroup = group ? groupKeyOf(group) : null;

  const candidates = await store.read(
    environment,
    async (state) =>
      state.matchmakingTickets
        .filter(
          (t) => t.status === "searching" && (onlyGroup === null || groupKeyOf(t) === onlyGroup),
        )
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .slice(0, limit),
    // Only the searching tickets: the sweep never loads matches, rosters, events or rooms.
    LUDO_SEARCHING_TICKETS_SCOPE,
  );

  // With coin tables flagged off, no queued coin-tier ticket can ever be
  // formed (and coin groups are never bot-filled, so a lone or partial one
  // would otherwise sit `searching` forever while the client keeps polling).
  // Retire every one, whatever its group size, so the client sees it end.
  const coinTablesEnabled = (dependencies.economyConfig ?? getEconomyConfig()).coinTablesEnabled;
  let retiredCoinTickets = 0;
  let expired = 0;
  const formable: LudoMatchmakingTicketRow[] = [];
  for (const ticket of candidates) {
    if (Date.parse(ticket.expiresAt) <= nowMs) {
      // Past its expiry: ends here, never formed into a match.
      await retireTicket(store, environment, ticket.ticketId);
      expired += 1;
    } else if (!coinTablesEnabled && ticket.coinTier !== null) {
      await retireTicket(store, environment, ticket.ticketId);
      retiredCoinTickets += 1;
    } else {
      formable.push(ticket);
    }
  }
  if (retiredCoinTickets > 0) {
    console.error(
      JSON.stringify({
        event: "ludo_matchmaking_coin_tickets_retired",
        environment,
        count: retiredCoinTickets,
      }),
    );
  }

  // Grouped by (mode, seatTarget, coinTier) so a coin-stake ticket is never
  // FIFO-matched against a free-play one, or against a different tier.
  const groups = new Map<string, LudoMatchmakingTicketRow[]>();
  for (const ticket of formable) {
    const key = groupKeyOf(ticket);
    const list = groups.get(key);
    if (list) list.push(ticket);
    else groups.set(key, [ticket]);
  }

  let matched = 0;
  let botFilled = 0;
  let failed = 0;

  // One failing group (an underfunded coin-tier ticket, an economy-store
  // outage, ...) must never abort the whole sweep (ludo-e2e LOG2): log it,
  // retire a ticket whose subject cannot cover the entry fee so it cannot
  // poison the queue every minute, and move on to the next group.
  const tryFormMatch = async (
    tickets: readonly LudoMatchmakingTicketRow[],
    botsNeeded: number,
    waitedMs?: number,
  ): Promise<boolean> => {
    try {
      await formMatch(store, environment, tickets, botsNeeded, dependencies, waitedMs);
      return true;
    } catch (error) {
      failed += 1;
      const stepError = error instanceof FormMatchStepError ? error : null;
      const cause = stepError ? stepError.cause : error;
      const insufficient = cause instanceof LudoInsufficientBalanceError;
      // A still-queued coin-tier ticket (created while the flag was on)
      // can never be formed once tables are disabled: retire the whole group.
      const disabled = cause instanceof LudoCoinTablesDisabledError;
      console.error(
        JSON.stringify({
          event: "ludo_matchmaking_form_failed",
          environment,
          ticket_ids: tickets.map((t) => t.ticketId),
          failed_ticket_id: stepError?.ticketId ?? null,
          coin_tier: tickets[0]?.coinTier ?? null,
          name: cause instanceof Error ? cause.name : typeof cause,
          message: (cause instanceof Error ? cause.message : String(cause)).slice(0, 500),
          ticket_retired: (insufficient && stepError !== null) || disabled,
        }),
      );
      if (insufficient && stepError) {
        await retireTicket(store, environment, stepError.ticketId);
      }
      if (disabled) {
        for (const ticket of tickets) await retireTicket(store, environment, ticket.ticketId);
      }
      return false;
    }
  };

  for (const ticketsInGroup of Array.from(groups.values())) {
    const seatTarget = ticketsInGroup[0].seatTarget;
    let remaining = [...ticketsInGroup].sort((a, b) => a.createdAt.localeCompare(b.createdAt));

    while (remaining.length >= seatTarget) {
      const batch = remaining.slice(0, seatTarget);
      remaining = remaining.slice(seatTarget);
      if (await tryFormMatch(batch, 0)) matched += 1;
    }

    // A coin-stake group is never bot-filled: a bot has no wallet to debit
    // an entry fee from, so a stalled coin-stake ticket just keeps
    // searching rather than being seated against an unpaid bot.
    if (remaining.length > 0 && remaining[0].coinTier === null) {
      const oldest = remaining[0];
      // The core policy decides (free ticket, bots allowed, past its jittered wait). Each ticket
      // has its own jittered wait and the ticket that fired the deadline need not be the oldest,
      // so the group fills as soon as any of its tickets is due.
      if (remaining.some((t) => ludoBotFillDecision(t, nowMs, botFillPolicy).fill)) {
        const botsNeeded = seatTarget - remaining.length;
        const waitedMs = Math.max(0, nowMs - Date.parse(oldest.createdAt));
        if (await tryFormMatch(remaining, botsNeeded, waitedMs)) botFilled += 1;
      }
    }
  }

  return { matched, botFilled, failed, ...(expired > 0 ? { expired } : {}) };
}

/** Marks a still-`searching` ticket `expired` (used when its subject can no
 * longer cover a coin-tier entry fee). Best-effort: a failure here is
 * logged and the ticket is simply retried on the next sweep. */
async function retireTicket(
  store: LudoStore,
  environment: LudoEnvironment,
  ticketId: string,
): Promise<void> {
  try {
    await store.transact(
      environment,
      async (state) => {
        const row = state.matchmakingTickets.find((t) => t.ticketId === ticketId);
        if (row && row.status === "searching") row.status = "expired";
      },
      ludoTicketScope([ticketId]),
    );
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "ludo_matchmaking_ticket_retire_failed",
        environment,
        ticket_id: ticketId,
        message: (error instanceof Error ? error.message : String(error)).slice(0, 500),
      }),
    );
  }
}

/**
 * Request-path matchmaking (ludo-e2e r3 S11): runs `sweepMatchmaking` right
 * away instead of leaving a ticket to the once-a-minute Cron sweep, which
 * kept two queued players apart for up to a minute (33 s in S11). Called
 * after a ticket is created (it may complete a group) and on a ticket poll
 * once a free-play ticket is past the bot-fill window. Best effort: a
 * failure is logged and the Cron sweep remains the backstop. Scoped to the
 * caller's `(mode, seatTarget, coinTier)` group, and run under the same
 * per-environment lock as the Cron sweep, so it returns at once (doing
 * nothing) while any other sweep is running.
 */
export async function sweepMatchmakingNow(
  store: LudoStore,
  environment: LudoEnvironment,
  group: MatchmakingGroup,
  dependencies: LudoServiceDependencies = {},
): Promise<void> {
  try {
    await sweepMatchmaking(store, environment, undefined, dependencies, group);
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "ludo_matchmaking_inline_sweep_failed",
        environment,
        message: (error instanceof Error ? error.message : String(error)).slice(0, 500),
      }),
    );
  }
}

/**
 * Whether a polled ticket should trigger `sweepMatchmakingNow`: a free-play ticket whose
 * bot-fill moment has passed. No per-instance throttle: the sweep takes the shared matchmaking
 * lock (`tryWithLock`, a database advisory lock) and returns at once when another sweep holds
 * it, and the first one that runs fills the ticket, so later polls no longer see it searching.
 * A coin-tier ticket is never bot-filled, so polling it never sweeps.
 */
export function ticketDueForBotFill(
  ticket: LudoMatchmakingTicket,
  nowMs: number = Date.now(),
): boolean {
  if (ticket.status !== "searching" || ticket.coinTier !== null) return false;
  return ludoBotFillDecision(ticket, nowMs).fill;
}
