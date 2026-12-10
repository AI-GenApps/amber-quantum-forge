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
import { randomUUID } from "node:crypto";
import { LUDO_BOT_SUBJECT_PREFIX } from "./bot-mover";
import type { LudoEnvironment, LudoMatchmakingTicket, LudoMode } from "./contracts";
import type { LudoCoinTableTier } from "./economy-config";
import {
  LudoInsufficientBalanceError,
  LudoTicketForbiddenError,
  LudoTicketNotCancellableError,
  LudoTicketNotFoundError,
} from "./errors";
import { createMatch, joinMatch, type LudoServiceDependencies } from "./service";
import type { LudoMatchmakingTicketRow, LudoStore } from "./store";

/** Default bot-fill wait, overridable via `LUDO_MATCHMAKING_BOT_FILL_SECONDS`. */
export const LUDO_MATCHMAKING_BOT_FILL_DEFAULT_SECONDS = 20;

/** How long an uncancelled, unmatched ticket is retained before it would be considered stale (row shape only; expiry sweeping is out of scope for this task). */
const LUDO_MATCHMAKING_TICKET_TTL_MS = 30 * 60 * 1000;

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

function computeTicketExpiry(nowIso: string): string {
  return new Date(Date.parse(nowIso) + LUDO_MATCHMAKING_TICKET_TTL_MS).toISOString();
}

function resolveBotFillWindowMs(): number {
  const raw = process.env.LUDO_MATCHMAKING_BOT_FILL_SECONDS;
  const seconds = raw ? Number(raw) : Number.NaN;
  const resolvedSeconds =
    Number.isFinite(seconds) && seconds > 0 ? seconds : LUDO_MATCHMAKING_BOT_FILL_DEFAULT_SECONDS;
  return resolvedSeconds * 1000;
}

/**
 * Submits a ticket into the matchmaking pool. Idempotency is enforced by
 * subject rather than a stored key (the `ludo_matchmaking_tickets` schema
 * from task 16 has no idempotency-key column, and no migration is added by
 * this task): a subject that already has a `searching` ticket for the same
 * `(mode, seatTarget)` gets that existing ticket back unchanged, so a
 * client retry after a dropped response can never create a duplicate
 * ticket for the same search.
 */
export async function createTicket(
  store: LudoStore,
  environment: LudoEnvironment,
  input: CreateTicketInput,
): Promise<CreateTicketResult> {
  return store.transact(environment, async (state) => {
    const existing = state.matchmakingTickets.find(
      (t) =>
        t.subject === input.subject &&
        t.status === "searching" &&
        t.mode === input.mode &&
        t.seatTarget === input.seatTarget &&
        (t.coinTier ?? undefined) === input.coinTier,
    );
    if (existing) return { ticket: toContractTicket(existing), idempotent: true };

    const now = new Date().toISOString();
    const row: LudoMatchmakingTicketRow = {
      ticketId: randomUUID(),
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
  });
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
): Promise<{ ticket: LudoMatchmakingTicket }> {
  return store.read(environment, async (state) => {
    const row = state.matchmakingTickets.find((t) => t.ticketId === ticketId);
    if (!row) throw new LudoTicketNotFoundError(ticketId);
    if (row.subject !== subject) throw new LudoTicketForbiddenError();
    return { ticket: toContractTicket(row) };
  });
}

/** Cancels a `searching` ticket owned by `subject`. */
export async function cancelTicket(
  store: LudoStore,
  environment: LudoEnvironment,
  subject: string,
  ticketId: string,
): Promise<{ ticket: LudoMatchmakingTicket }> {
  return store.transact(environment, async (state) => {
    const row = state.matchmakingTickets.find((t) => t.ticketId === ticketId);
    if (!row) throw new LudoTicketNotFoundError(ticketId);
    if (row.subject !== subject) throw new LudoTicketForbiddenError();
    if (row.status !== "searching") throw new LudoTicketNotCancellableError();
    row.status = "cancelled";
    return { ticket: toContractTicket(row) };
  });
}

export interface SweepMatchmakingResult {
  /** Number of matches formed purely from FIFO-matched human tickets. */
  matched: number;
  /** Number of matches started by filling a stalled group's remaining seats with bots. */
  botFilled: number;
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
        bot: { difficulty: DEFAULT_BOT_DIFFICULTY },
      },
      dependencies,
    );
  }

  await store.transact(environment, async (state) => {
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
  });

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
  const botFillWindowMs = resolveBotFillWindowMs();
  const onlyGroup = group ? groupKeyOf(group) : null;

  const candidates = await store.read(environment, async (state) =>
    state.matchmakingTickets
      .filter(
        (t) => t.status === "searching" && (onlyGroup === null || groupKeyOf(t) === onlyGroup),
      )
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .slice(0, limit),
  );

  // Grouped by (mode, seatTarget, coinTier) so a coin-stake ticket is never
  // FIFO-matched against a free-play one, or against a different tier.
  const groups = new Map<string, LudoMatchmakingTicketRow[]>();
  for (const ticket of candidates) {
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
  ): Promise<boolean> => {
    try {
      await formMatch(store, environment, tickets, botsNeeded, dependencies);
      return true;
    } catch (error) {
      failed += 1;
      const stepError = error instanceof FormMatchStepError ? error : null;
      const cause = stepError ? stepError.cause : error;
      const insufficient = cause instanceof LudoInsufficientBalanceError;
      console.error(
        JSON.stringify({
          event: "ludo_matchmaking_form_failed",
          environment,
          ticket_ids: tickets.map((t) => t.ticketId),
          failed_ticket_id: stepError?.ticketId ?? null,
          coin_tier: tickets[0]?.coinTier ?? null,
          name: cause instanceof Error ? cause.name : typeof cause,
          message: (cause instanceof Error ? cause.message : String(cause)).slice(0, 500),
          ticket_retired: insufficient && stepError !== null,
        }),
      );
      if (insufficient && stepError) {
        await retireTicket(store, environment, stepError.ticketId);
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
      const ageMs = nowMs - Date.parse(oldest.createdAt);
      if (ageMs >= botFillWindowMs) {
        const botsNeeded = seatTarget - remaining.length;
        if (await tryFormMatch(remaining, botsNeeded)) botFilled += 1;
      }
    }
  }

  return { matched, botFilled, failed };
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
    await store.transact(environment, async (state) => {
      const row = state.matchmakingTickets.find((t) => t.ticketId === ticketId);
      if (row && row.status === "searching") row.status = "expired";
    });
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

/** Minimum gap between poll-triggered bot-fill sweeps of one environment
 * from one server instance, so a crowd of polling clients cannot turn
 * every 1 s poll into a sweep. */
export const LUDO_POLL_SWEEP_MIN_INTERVAL_MS = 3_000;

const lastPollSweepAtMs = new Map<LudoEnvironment, number>();

/** Test seam: forgets the poll-sweep throttle state. */
export function resetPollSweepThrottleForTest(): void {
  lastPollSweepAtMs.clear();
}

/** Whether a polled ticket should trigger `sweepMatchmakingNow`: a free-play
 * ticket still searching past the bot-fill window (a coin-tier ticket is
 * never bot-filled, so polling it must not sweep every time), and no other
 * poll on this instance triggered one for this environment in the last
 * `LUDO_POLL_SWEEP_MIN_INTERVAL_MS`. Claims the throttle slot when it
 * returns `true`. */
export function ticketDueForBotFill(
  environment: LudoEnvironment,
  ticket: LudoMatchmakingTicket,
  nowMs: number = Date.now(),
): boolean {
  if (ticket.status !== "searching" || ticket.coinTier !== null) return false;
  if (nowMs - Date.parse(ticket.createdAt) < resolveBotFillWindowMs()) return false;
  const last = lastPollSweepAtMs.get(environment);
  if (last !== undefined && nowMs - last < LUDO_POLL_SWEEP_MIN_INTERVAL_MS) return false;
  lastPollSweepAtMs.set(environment, nowMs);
  return true;
}
