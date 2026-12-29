/// Coin-stake table helpers extracted from `service.ts` (task 26c): entry-fee
/// debit/rollback around match create/join, and escrow settlement (payout on
/// finish, refund on abandon) shared by every place `service.ts` can produce
/// a `finished`/`abandoned` match, plus the escrow self-heal and
/// compensating cleanup `createMatch` uses (ludo-e2e LOG1). Split out to keep
/// `service.ts` under this repo's max-file-lines limit; these are still
/// called synchronously from `service.ts`.
import { timeSpan } from "@repo/db";
import { isServerBotSubject } from "./bot-mover";
import { loadCoinSeatStatus, planCoinSettlement } from "./coin-forfeit";
import type { LudoEnvironment, LudoMatchView } from "./contracts";
import { isDeletedLudoSubject } from "./deleted-subject";
import { getEconomyConfig, type LudoCoinTableTier, type LudoEconomyConfig } from "./economy-config";
import type { LudoEconomyStore } from "./economy-store";
import {
  LudoCoinTablesDisabledError,
  LudoCoinTierInvalidError,
  LudoError,
  LudoInsufficientBalanceError,
} from "./errors";
import { grantFreePlayWinReward } from "./free-play-reward";
import type { LudoServiceDependencies } from "./service-types";
import { type LudoStore, ludoMatchScope } from "./store";

/** Computed once from the active `LudoEconomyConfig` and the match's seat
 * count: the full pot and rake a coin-stake match's escrow row holds. */
export interface CoinStakeTerms {
  tier: LudoCoinTableTier;
  entryFee: number;
  pot: number;
  rake: number;
}

/** Throws `LudoCoinTablesDisabledError` unless the `coinTablesEnabled`
 * flag is on. Every path that creates or joins a coin-stake table, or would
 * debit an entry fee, goes through this. */
export function assertCoinTablesEnabled(
  economyConfig: LudoEconomyConfig = getEconomyConfig(),
): void {
  if (!economyConfig.coinTablesEnabled) throw new LudoCoinTablesDisabledError();
}

export function resolveCoinStakeTerms(
  economyConfig: LudoEconomyConfig,
  tier: LudoCoinTableTier,
  seats: number,
): CoinStakeTerms {
  assertCoinTablesEnabled(economyConfig);
  const tierConfig = economyConfig.coinTables[tier];
  if (!tierConfig) throw new LudoCoinTierInvalidError(tier);
  const pot = tierConfig.entryFee * seats;
  const rake = Math.round((pot * tierConfig.rakePercentOfGrossPot) / 100);
  return { tier, entryFee: tierConfig.entryFee, pot, rake };
}

export function requireEconomyStore(dependencies: LudoServiceDependencies): LudoEconomyStore {
  if (!dependencies.economyStore) {
    throw new LudoError(
      503,
      "ludo_unavailable",
      "Ludo economy service is unavailable for coin-stake tables",
    );
  }
  return dependencies.economyStore;
}

/** Upper bound on refunded-and-retried entry attempts per `(matchId,
 * subject)`; a real player never gets near it. */
const MAX_COIN_ENTRY_ATTEMPTS = 20;

/** Ledger key of entry attempt `attempt` for `(matchId, subject)`. Attempt
 * 0 keeps the original `coin_table_entry:{match}:{subject}` key, so rows
 * written before attempts existed still read as attempt 0. */
export function coinEntryKey(matchId: string, subject: string, attempt: number): string {
  const base = `coin_table_entry:${matchId}:${subject}`;
  return attempt === 0 ? base : `${base}:${attempt}`;
}

/** Ledger key of the compensating refund for entry attempt `attempt`. */
export function coinEntryRollbackKey(matchId: string, subject: string, attempt: number): string {
  const base = `coin_table_entry_rollback:${matchId}:${subject}`;
  return attempt === 0 ? base : `${base}:${attempt}`;
}

/** Debits `subject`'s coin balance for a coin-stake entry, idempotent per
 * `(matchId, subject)` so a retried create/join never double-charges.
 *
 * Every entry attempt has its own ledger key (`coinEntryKey`). An attempt
 * that a failed join already refunded (`rollbackCoinStakeEntry`) no longer
 * backs anything, so a later join debits the next attempt instead of
 * replaying the refunded one (which would seat the player for free). An
 * attempt that was charged and not refunded is a live entry: this call is
 * then an idempotent replay and charges nothing.
 *
 * Returns the attempt number *this* call charged, or `null` for a replay of
 * a live entry an earlier or concurrent call already applied. Throws
 * `LudoInsufficientBalanceError` *before* touching the ledger when the
 * balance is too low — the caller (`createMatch`/`joinMatch`) always runs
 * this before writing the match/player row, never after. */
export async function debitCoinStakeEntry(
  dependencies: LudoServiceDependencies,
  environment: LudoEnvironment,
  matchId: string,
  subject: string,
  entryFee: number,
): Promise<number | null> {
  const economyStore = requireEconomyStore(dependencies);
  const balance = await economyStore.getBalance(environment, subject, "coins");
  if (balance < entryFee) throw new LudoInsufficientBalanceError();
  let attempt = 0;
  for (let tries = 0; tries < MAX_COIN_ENTRY_ATTEMPTS; tries++) {
    const result = await economyStore.appendLedgerEntry(environment, {
      subject,
      currency: "coins",
      delta: -entryFee,
      reason: "coin_table_entry",
      sourceRef: matchId,
      idempotencyKey: coinEntryKey(matchId, subject, attempt),
      now: new Date().toISOString(),
    });
    if (result.applied) return attempt;
    // A replay: only the (rare) replay path reads this subject's ledger.
    const keys = new Set(
      (await economyStore.listWalletTransactions(environment, subject, "coins"))
        .filter((row) => row.sourceRef === matchId)
        .map((row) => row.idempotencyKey),
    );
    const refunded = (n: number): boolean => keys.has(coinEntryRollbackKey(matchId, subject, n));
    if (!refunded(attempt)) return null;
    while (keys.has(coinEntryKey(matchId, subject, attempt)) && refunded(attempt)) attempt += 1;
    // A later attempt that is charged and not refunded is the live entry.
    if (keys.has(coinEntryKey(matchId, subject, attempt))) return null;
  }
  throw new LudoError(409, "ludo_match_not_joinable", "Too many coin-table entry attempts");
}

/** Compensating refund for entry attempt `attempt` debited by
 * `debitCoinStakeEntry` whose match-row write subsequently failed (so the
 * subject was charged for a match that was never created/joined) — keyed
 * per `(matchId, subject, attempt)` via a distinct idempotency key
 * (`coinEntryRollbackKey`), so it can never collide with (or be replayed
 * as) a real match-resolution refund, and so a later re-join is charged
 * under a fresh attempt. Swallows its own errors: called from a `catch`
 * block that must still propagate the original failure. */
export async function rollbackCoinStakeEntry(
  dependencies: LudoServiceDependencies,
  environment: LudoEnvironment,
  matchId: string,
  subject: string,
  entryFee: number,
  attempt = 0,
): Promise<void> {
  const economyStore = dependencies.economyStore;
  if (!economyStore) return;
  try {
    await economyStore.appendLedgerEntry(environment, {
      subject,
      currency: "coins",
      delta: entryFee,
      reason: "coin_table_refund",
      sourceRef: matchId,
      idempotencyKey: coinEntryRollbackKey(matchId, subject, attempt),
      now: new Date().toISOString(),
    });
  } catch {
    // Best-effort only — the original failure is what the caller reports.
  }
}

/** Creates the escrow row for an already-committed coin-stake match if it
 * is missing (idempotent in both economy stores: an existing row is
 * returned unchanged). Only a still-`waiting` match is healed — a match
 * that already started or ended without an escrow row is left alone rather
 * than given a `held` escrow nothing would ever settle. */
export async function ensureCoinStakeEscrow(
  dependencies: LudoServiceDependencies,
  environment: LudoEnvironment,
  matchState: LudoMatchView["matchState"],
  coinStake: CoinStakeTerms,
): Promise<void> {
  if (matchState.status !== "waiting") return;
  const economyStore = requireEconomyStore(dependencies);
  const existing = await economyStore.getEscrow(environment, matchState.matchId);
  if (existing) return;
  await economyStore.createEscrow(environment, {
    matchId: matchState.matchId,
    tier: coinStake.tier,
    pot: coinStake.pot,
    rake: coinStake.rake,
    createdAt: new Date().toISOString(),
  });
}

/** Compensating write for `createMatch`: removes a just-committed coin-stake
 * match (and its seat-0 player / create_match command rows) whose escrow row
 * could not be created, so a retry with the same idempotency key starts
 * over cleanly instead of replaying an unescrowed match. Only ever removes
 * a match still in `waiting` with nobody but the creator seated. Swallows
 * its own errors: the caller still refunds the debit and rethrows the
 * original failure. */
export async function discardUnescrowedMatch(
  store: LudoStore,
  environment: LudoEnvironment,
  matchId: string,
): Promise<void> {
  try {
    await store.transact(
      environment,
      async (state) => {
        const row = state.matches.find((m) => m.matchId === matchId);
        if (row?.status !== "waiting") return;
        if (state.players.filter((p) => p.matchId === matchId).length > 1) return;
        state.matches = state.matches.filter((m) => m.matchId !== matchId);
        state.players = state.players.filter((p) => p.matchId !== matchId);
        state.commands = state.commands.filter((c) => c.matchId !== matchId);
        state.events = state.events.filter((e) => e.matchId !== matchId);
      },
      ludoMatchScope(matchId),
    );
  } catch (cleanupError) {
    console.error(
      JSON.stringify({
        event: "ludo_coin_match_cleanup_failed",
        match_id: matchId,
        message: (cleanupError instanceof Error
          ? cleanupError.message
          : String(cleanupError)
        ).slice(0, 500),
      }),
    );
  }
}

/**
 * Resolves a coin-stake match's escrow once its match reaches `finished`
 * (credit payouts + rake) or `abandoned` (refund every seated human's entry
 * fee in full) — task 26c. Called after every place `service.ts` can
 * produce one of those two statuses (a gameplay command's own finish,
 * `claim_timeout`, the lazy check inside `getMatchState`, and the Cron
 * sweeper), always *after* the triggering `store.transact()` has already
 * committed, exactly like `publishMatchView`.
 *
 * Idempotent and race-safe by construction, not by locking: `getEscrow`'s
 * `status !== "held"` check makes a second call for an already-resolved
 * match a no-op, and every ledger credit below carries a deterministic
 * `(matchId, subject, reason)` idempotency key, so two overlapping callers
 * (e.g. a duplicate `claim_timeout` racing the Cron sweeper) can each
 * attempt the same credits without either double-paying or double-refunding
 * — the second writer's `appendLedgerEntry` calls are no-ops. A no-op
 * `economyStore` (free-play call sites, or a match with no escrow row at
 * all) returns immediately.
 */
export async function settleCoinStakeMatch(
  store: LudoStore,
  environment: LudoEnvironment,
  matchState: LudoMatchView["matchState"],
  dependencies: LudoServiceDependencies,
): Promise<void> {
  if (matchState.friendTableId || !dependencies.economyStore) return;
  if (matchState.status !== "finished" && matchState.status !== "abandoned") return;
  await timeSpan("settle", () => settleEndedMatch(store, environment, matchState, dependencies));
}

async function settleEndedMatch(
  store: LudoStore,
  environment: LudoEnvironment,
  matchState: LudoMatchView["matchState"],
  dependencies: LudoServiceDependencies,
): Promise<void> {
  const economyStore = dependencies.economyStore;
  if (!economyStore) return;

  const escrow = await economyStore.getEscrow(environment, matchState.matchId);
  // Only server-created bots (`bot:` subjects) are excluded from credits. A
  // human seat bot-filled after repeated timeouts also has `isBot` set, but
  // it still belongs to the human who paid the entry fee, so it must be paid
  // (ludo-e2e r3 S11: three won coin matches paid nobody).
  const botSubjectsOfMatch = async (): Promise<Set<string>> => {
    const botSeats = await store.read(
      environment,
      async (state) => {
        const seats = new Set<number>();
        for (const p of state.players) {
          if (p.matchId === matchState.matchId && p.isBot && isServerBotSubject(p.subject)) {
            seats.add(p.seat);
          }
        }
        return seats;
      },
      ludoMatchScope(matchState.matchId),
    );
    return new Set(matchState.players.filter((p) => botSeats.has(p.seat)).map((p) => p.subject));
  };
  if (!escrow) {
    // No escrow row: a free-play match. Task 26h pays the winner a daily-
    // capped coin reward, idempotent per match. Bot policy (epic 33): bot
    // results never change coin balances, so nothing is paid when a server
    // bot sat at the table or when a bot (including an AFK takeover of a
    // human seat) won.
    if (matchState.status === "finished") {
      const serverBots = await botSubjectsOfMatch();
      const winnerSeat = matchState.winnerOrder[0];
      const winnerIsBot = await store.read(
        environment,
        async (state) =>
          state.players.some(
            (p) => p.matchId === matchState.matchId && p.seat === winnerSeat && p.isBot,
          ),
        ludoMatchScope(matchState.matchId),
      );
      if (serverBots.size === 0 && !winnerIsBot) {
        await grantFreePlayWinReward(
          economyStore,
          environment,
          matchState,
          serverBots,
          dependencies.economyConfig ?? getEconomyConfig(),
        );
      }
    }
    return;
  }
  if (escrow.status !== "held") return;

  const isBotSubject = await botSubjectsOfMatch();
  const subjectAtSeat = (seat: number | undefined): string | undefined =>
    seat === undefined ? undefined : matchState.players.find((p) => p.seat === seat)?.subject;
  const now = new Date().toISOString();

  const credit = async (
    subject: string | undefined,
    amount: number,
    reason: "coin_table_refund" | "coin_table_payout",
  ): Promise<void> => {
    if (!subject || amount <= 0 || isBotSubject.has(subject)) return;
    if (isDeletedLudoSubject(subject)) return;
    await economyStore.appendLedgerEntry(environment, {
      subject,
      currency: "coins",
      delta: amount,
      reason,
      sourceRef: matchState.matchId,
      idempotencyKey: `${reason}:${matchState.matchId}:${subject}`,
      now,
    });
  };

  if (matchState.status === "abandoned") {
    const entryFee = Math.floor(escrow.pot / matchState.players.length);
    for (const player of matchState.players) {
      await credit(player.subject, entryFee, "coin_table_refund");
    }
    await economyStore.resolveEscrow(environment, matchState.matchId, "refunded", now);
    return;
  }

  // "finished": pay out per the 2p/4p rules (task 26c), minus whatever a
  // coin-table forfeit changes (`coin-forfeit.ts`): never-connected seats
  // are refunded, forfeited seats are never paid, and the percentages apply
  // to the pot those refunds leave. The rake is never credited to any
  // subject; it is whatever the pot leaves uncredited.
  const economyConfig = dependencies.economyConfig ?? getEconomyConfig();
  const plan = planCoinSettlement({
    pot: escrow.pot,
    seatCount: matchState.players.length,
    tierConfig: economyConfig.coinTables[escrow.tier],
    winnerOrder: matchState.winnerOrder,
    status: await loadCoinSeatStatus(store, environment, matchState.matchId),
  });
  for (const seat of plan.refundSeats) {
    await credit(subjectAtSeat(seat), plan.entryFee, "coin_table_refund");
  }
  if (plan.voided) {
    // A void match (2p opponent never connected, or no non-forfeited seat
    // placed): every seat was refunded in full above and no rake is taken.
    await economyStore.resolveEscrow(environment, matchState.matchId, "refunded", now);
    return;
  }
  for (const payout of plan.payouts) {
    await credit(subjectAtSeat(payout.seat), payout.amount, "coin_table_payout");
  }
  await economyStore.resolveEscrow(environment, matchState.matchId, "paid_out", now);
}

/** Per economy store (so separate stores, e.g. in tests, never share it):
 * `environment:matchId` of matches this instance already settled. */
const settledByEconomyStore = new WeakMap<LudoEconomyStore, Set<string>>();
const SETTLED_CACHE_LIMIT = 2_000;

/**
 * `settleCoinStakeMatch` for the polling read path: a finished/abandoned
 * match is polled every ~1.5 s by each seat until its clients leave the
 * board, and every poll would otherwise re-run the (idempotent) escrow and
 * free-play-reward checks. Once one call on this instance has completed for
 * a match, later polls skip it; any other caller still settles directly.
 */
export async function settleCoinStakeMatchOnce(
  store: LudoStore,
  environment: LudoEnvironment,
  matchState: LudoMatchView["matchState"],
  dependencies: LudoServiceDependencies,
): Promise<void> {
  const economyStore = dependencies.economyStore;
  if (!economyStore) return;
  if (matchState.status !== "finished" && matchState.status !== "abandoned") return;
  let settled = settledByEconomyStore.get(economyStore);
  if (!settled) {
    settled = new Set();
    settledByEconomyStore.set(economyStore, settled);
  }
  const key = `${environment}:${matchState.matchId}`;
  if (settled.has(key)) return;
  await settleCoinStakeMatch(store, environment, matchState, dependencies);
  if (settled.size >= SETTLED_CACHE_LIMIT) settled.clear();
  settled.add(key);
}
