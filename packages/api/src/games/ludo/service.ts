/// Transactional command service (task 18): applies `LudoCommand`s against
/// `LudoStore` (task 16) using task 17's pure TS engine.
///
/// Every state-changing call runs inside a single `LudoStore.transact()`:
/// load the match/player/event rows for the scope, short-circuit on a
/// repeated idempotency key before any engine logic runs, otherwise
/// validate seat ownership/phase/turn, reconstruct the current engine
/// `LudoMatchState` by replaying `ludo_events` (the match/player rows only
/// cache a few scalar fields for fast reads — see `reconstructEngineState`),
/// apply the engine transition, append its events at the next `sequence`,
/// update the cached scalar fields, and record the command's idempotency
/// result — all before the transaction's `operation` returns, so a thrown
/// error (illegal move, wrong turn, ...) leaves the working state
/// unmodified and the store commits nothing (see `LudoStore.transact`'s
/// contract in `store.ts` and its in-memory/Drizzle implementations).
import { randomUUID } from "node:crypto";
import {
  assertCoinTablesEnabled,
  type CoinStakeTerms,
  debitCoinStakeEntry,
  discardUnescrowedMatch,
  ensureCoinStakeEscrow,
  requireEconomyStore,
  resolveCoinStakeTerms,
  rollbackCoinStakeEntry,
  settleCoinStakeMatch,
} from "./coin-stake";
import type { LudoCommand, LudoEnvironment, LudoMode } from "./contracts";
import { LUDO_GAME_ID } from "./deadlines";
import { ScriptedFirstDiceSource } from "./debug-dice";
import { CsprngDiceSource } from "./dice";
import { getEconomyConfig, type LudoCoinTableTier } from "./economy-config";
import {
  applyMove,
  type LudoMatchState as EngineMatchState,
  LUDO_MAX_SEATS,
  LUDO_MIN_SEATS,
  LUDO_RULESETS_BY_ID,
  type LudoReplayEvent,
  rollDice,
  withSurrenderRules,
} from "./engine";
import {
  LudoError,
  LudoForbiddenSeatError,
  LudoIdempotencyConflictError,
  LudoIllegalMoveError,
  LudoMatchNotFoundError,
  LudoMatchNotJoinableError,
  LudoWrongPhaseError,
  LudoWrongTurnError,
} from "./errors";
import { detectAbsence, presence, returnSeat } from "./friend-pause";
import {
  appendEvents,
  ENGINE_PHASE_TO_WIRE,
  publicStateFor,
  publishMatchView,
  recentEventsFrom,
  reconstructEngineState,
  seatExits,
} from "./match-view";
import { canReclaim, reclaimSeat, restoreHuman } from "./reclaim";
import { claimTimeout, surrenderMatch } from "./seat-commands";
import { seatPersonaFor } from "./seat-identity";
import { humanSeat } from "./seating";
import type { LudoCommandResult, LudoServiceDependencies } from "./service-types";
import {
  type LudoMatchRow,
  type LudoState,
  type LudoStore,
  ludoMatchRosterScope,
  ludoMatchScope,
  queueTelemetry,
  retryOnMatchConflict,
} from "./store";
import { applyLazyUpdates } from "./sweep";
import {
  computeFirstTurnDeadline,
  computeTurnDeadline,
  LUDO_FORFEIT_MISS_THRESHOLD,
} from "./timeout";

export { getMatchState, getMatchView } from "./match-reads";
export type { LudoCommandResult, LudoServiceDependencies } from "./service-types";
export { LUDO_SWEEP_BATCH_LIMIT, sweepTimeouts } from "./sweep";

export interface CreateMatchInput {
  subject: string;
  mode: LudoMode;
  seats: number;
  idempotencyKey: string;
  /** Set for a coin-stake table (task 26c): the seat-0 subject's entry fee
   * is debited, the match row is written, and then a `ludo_coin_table_escrow`
   * row is created for the full `seats * tier.entryFee` pot (the escrow row
   * has a foreign key to the match row, so it must come second).
   * Omitted (the default) for free-play matches, which never touch the
   * economy store. */
  coinTier?: LudoCoinTableTier;
  /**
   * The seat-0 player's own profile name, sanitized. Honoured only for a private room
   * (`matchOrigin: "room"`, where no bot can sit); every other match gives the seat a generated
   * persona (`bot-policy.md`).
   */
  profileName?: string | null;
}

export interface JoinMatchInput {
  subject: string;
  matchId: string;
  idempotencyKey: string;
  /** The joining player's own profile name, sanitized. Honoured only in a private room. */
  profileName?: string | null;
  /**
   * Set only by matchmaking bot-fill (task 20): seats a stalled ticket's
   * remaining slots with a bot player instead of a human subject. `subject`
   * is still required (a synthetic id such as `bot:<uuid>`) so the roster's
   * seat-uniqueness/full-seat bookkeeping stays unchanged for a bot seat.
   */
  bot?: {
    difficulty: string;
    /** How long the ticket this bot completes waited (ms), recorded with the `bot_filled` telemetry. */
    waitedMs?: number;
  };
}

/**
 * Creates a match in the `"waiting"` status with the caller seated at seat
 * 0, recording `matchOrigin` exactly as given (`"direct"` for this task's
 * plain create path; tasks 20/21 pass `"matchmaking"`/`"room"` through this
 * same function rather than writing `ludo_matches.match_origin` themselves).
 */
export async function createMatch(
  store: LudoStore,
  environment: LudoEnvironment,
  input: CreateMatchInput,
  matchOrigin: LudoMatchRow["matchOrigin"],
  dependencies: LudoServiceDependencies = {},
  /** `publish: false` skips the match-view publish (`joinRoom` publishes
   * the match once, after its own join, instead of twice). */
  options: { publish?: boolean } = {},
): Promise<LudoCommandResult> {
  const ruleset = LUDO_RULESETS_BY_ID[input.mode];
  if (!ruleset) throw new LudoMatchNotJoinableError(`Unknown ludo mode: ${input.mode}`);
  if (
    !Number.isInteger(input.seats) ||
    input.seats < LUDO_MIN_SEATS ||
    input.seats > LUDO_MAX_SEATS
  ) {
    throw new LudoMatchNotJoinableError(`seats must be ${LUDO_MIN_SEATS}..${LUDO_MAX_SEATS}`);
  }

  const coinStake: CoinStakeTerms | null = input.coinTier
    ? resolveCoinStakeTerms(
        dependencies.economyConfig ?? getEconomyConfig(),
        input.coinTier,
        input.seats,
      )
    : null;

  // Idempotent-replay short-circuit, checked *before* any coin-stake side
  // effect: a retried create_match (same idempotencyKey) must return the
  // original match without ever re-debiting an entry fee it already
  // charged on its first successful call.
  // Looked up by idempotency key alone (any match), never by loading every
  // command of the environment. A free-play create needs no pre-read: the
  // in-transaction re-check below returns the same replay.
  const publish = options.publish !== false;
  const existingCommand = !coinStake
    ? null
    : await store.read(
        environment,
        async (state) =>
          state.commands.find(
            (c) => c.commandType === "create_match" && c.idempotencyKey === input.idempotencyKey,
          ) ?? null,
        { matchIds: [], commandKeys: [input.idempotencyKey], matchRowsOnly: true },
      );
  if (existingCommand) {
    const replay = await store.transact(
      environment,
      async (state) => {
        const row = state.matches.find((m) => m.matchId === existingCommand.matchId);
        if (!row) throw new LudoMatchNotFoundError(existingCommand.matchId);
        return { matchState: publicStateFor(state, row), idempotent: true };
      },
      ludoMatchScope(existingCommand.matchId),
    );
    // Self-heal (ludo-e2e LOG1): a crash between the match-row commit and
    // the escrow insert below would otherwise leave a coin-stake match with
    // no escrow row, which `joinMatch` would then treat as free-play.
    if (coinStake)
      await ensureCoinStakeEscrow(dependencies, environment, replay.matchState, coinStake);
    if (publish) await publishMatchView(store, environment, replay.matchState, dependencies);
    return replay;
  }

  const matchId = randomUUID();
  if (coinStake) {
    // Rejects on insufficient balance before anything else touches the
    // ludo store, per task 26c's Context/Decisions ("a player with
    // insufficient balance must be rejected before the match is created,
    // not mid-match"). Deliberately outside the `try` below: when this
    // throws, nothing was debited, so there is nothing to roll back.
    await debitCoinStakeEntry(
      dependencies,
      environment,
      matchId,
      input.subject,
      coinStake.entryFee,
    );
  }

  // Order matters (ludo-e2e LOG1): debit -> match row -> escrow row.
  // `ludo_coin_table_escrow` has a foreign key to `ludo_matches`
  // (`ludo_coin_table_escrow_match_fk`), so the escrow row can only be
  // inserted once the match row is committed. Every failure after the
  // debit refunds it, and a failure after the match commit also removes
  // the just-created (still empty, `waiting`) match so no unescrowed coin
  // match is ever left behind for later joiners to join for free.
  let matchCommitted = false;
  let result: LudoCommandResult;
  try {
    const created = await store.transact(
      environment,
      async (state): Promise<LudoCommandResult | { racedMatchId: string }> => {
        // Re-check idempotency inside the transaction, covering the (narrow)
        // race window between the read above and this write. A raced
        // duplicate returns the winner's match (read below, with its events);
        // this call's own debit (keyed by this call's unused `matchId`) is
        // refunded below.
        const raced = state.commands.find(
          (c) => c.commandType === "create_match" && c.idempotencyKey === input.idempotencyKey,
        );
        if (raced) return { racedMatchId: raced.matchId };

        const now = new Date().toISOString();
        const row: LudoMatchRow = {
          matchId,
          environment,
          mode: input.mode,
          status: "waiting",
          seatCount: input.seats,
          rulesVersion: ruleset.rulesVersion,
          currentTurnSeat: 0,
          phase: "awaiting_roll",
          sixStreak: 0,
          turnDeadlineAt: null,
          revision: 0,
          matchOrigin,
          createdAt: now,
          updatedAt: now,
        };
        state.matches.push(row);
        state.players.push(humanSeat(row, [], input.subject, input.profileName, now));
        state.commands.push({
          matchId,
          environment,
          idempotencyKey: input.idempotencyKey,
          commandType: "create_match",
          // The tier lets the timeout path tell a coin table apart inside
          // the match's own transaction (`coin-forfeit.ts`'s `coinTierOfMatch`).
          resultSummary: coinStake ? { matchId, coinTier: coinStake.tier } : { matchId },
          createdAt: now,
        });

        return { matchState: publicStateFor(state, row), idempotent: false };
      },
      // The new match's own rows are inserted, never read back, so no other
      // match, roster, ticket or room row is loaded; the key brings in a
      // raced duplicate's create_match command.
      {
        matchIds: [],
        commandKeys: [input.idempotencyKey],
        matchRowsOnly: true,
        matchTablesOnly: true,
      },
    );
    if ("racedMatchId" in created) {
      const racedMatchId = created.racedMatchId;
      result = await store.read(
        environment,
        async (state) => {
          const row = state.matches.find((m) => m.matchId === racedMatchId);
          if (!row) throw new LudoMatchNotFoundError(racedMatchId);
          return { matchState: publicStateFor(state, row), idempotent: true };
        },
        ludoMatchScope(racedMatchId),
      );
    } else {
      result = created;
    }
    matchCommitted = !result.idempotent;

    if (coinStake) {
      if (result.idempotent) {
        // Lost the race: this call's debit paid for a match that was never
        // written. Refund it, and make sure the winner's match is escrowed.
        await rollbackCoinStakeEntry(
          dependencies,
          environment,
          matchId,
          input.subject,
          coinStake.entryFee,
        );
        await ensureCoinStakeEscrow(dependencies, environment, result.matchState, coinStake);
      } else {
        await requireEconomyStore(dependencies).createEscrow(environment, {
          matchId,
          tier: coinStake.tier,
          pot: coinStake.pot,
          rake: coinStake.rake,
          createdAt: new Date().toISOString(),
        });
      }
    }
  } catch (cause) {
    if (coinStake) {
      if (matchCommitted) await discardUnescrowedMatch(store, environment, matchId);
      await rollbackCoinStakeEntry(
        dependencies,
        environment,
        matchId,
        input.subject,
        coinStake.entryFee,
      );
    }
    throw cause;
  }

  if (publish) await publishMatchView(store, environment, result.matchState, dependencies);
  return result;
}

/**
 * Joins `input.subject` into the next open seat of an existing `"waiting"`
 * match created via `createMatch`/matchmaking/rooms. Once the last seat is
 * filled the match transitions to `"active"`, seat 0 to move first — this
 * is a pure roster/status change; no engine events are appended (the
 * engine's own initial state is exactly what replaying zero events over
 * the full roster produces, so nothing needs to be recorded up front).
 */
export async function joinMatch(
  store: LudoStore,
  environment: LudoEnvironment,
  input: JoinMatchInput,
  dependencies: LudoServiceDependencies = {},
): Promise<LudoCommandResult> {
  // A coin-stake match is detected server-side from its escrow row — never
  // from a client-supplied flag — so a join can never be tricked into
  // skipping (or double-charging) the entry fee. Skipped for a bot-fill
  // join (`input.bot` set): bots never hold a wallet, so matchmaking never
  // bot-fills a coin-stake table's remaining seats (see
  // `matchmaking-service.ts`'s tier-aware grouping).
  // The escrow lookup (one primary-key read) comes first, so a free-play
  // join never pays for the replay/seat-count read below.
  let coinEntry: { fee: number; attempt: number } | null = null;
  const economyStore = input.bot === undefined ? dependencies.economyStore : undefined;
  const escrow = economyStore ? await economyStore.getEscrow(environment, input.matchId) : null;
  if (escrow && escrow.status === "held") {
    const { alreadyJoined, seatCount } = await store.read(
      environment,
      async (state) => {
        const alreadyJoined = state.commands.some(
          (c) => c.matchId === input.matchId && c.idempotencyKey === input.idempotencyKey,
        );
        const row = state.matches.find((m) => m.matchId === input.matchId);
        if (!alreadyJoined && !row) throw new LudoMatchNotFoundError(input.matchId);
        return { alreadyJoined, seatCount: row?.seatCount ?? 0 };
      },
      ludoMatchRosterScope(input.matchId),
    );
    if (!alreadyJoined) {
      // A new seat debits an entry fee: refused while coin tables are
      // flagged off. An already-seated player's idempotent retry (the
      // `alreadyJoined` replay above) debits nothing, so it stays allowed.
      assertCoinTablesEnabled(dependencies.economyConfig);
      const entryFee = Math.floor(escrow.pot / seatCount);
      const attempt = await debitCoinStakeEntry(
        dependencies,
        environment,
        input.matchId,
        input.subject,
        entryFee,
      );
      // Only a debit this call actually applied may be rolled back below:
      // a replay means a concurrent join with the same key owns the fee.
      if (attempt !== null) coinEntry = { fee: entryFee, attempt };
    }
  }

  try {
    // A concurrent join that took the same seat first (or the final seat's
    // revision bump) loses with `ludo_match_conflict`: re-run against the
    // winner's roster, which picks the next seat, reports the match full, or
    // replays this call's own idempotency key.
    const result = await retryOnMatchConflict(() =>
      store.transact(
        environment,
        async (state) => {
          const row = state.matches.find((m) => m.matchId === input.matchId);
          if (!row) throw new LudoMatchNotFoundError(input.matchId);

          const existingCommand = state.commands.find(
            (c) => c.matchId === input.matchId && c.idempotencyKey === input.idempotencyKey,
          );
          if (existingCommand) {
            if (existingCommand.commandType !== "join_match")
              throw new LudoIdempotencyConflictError();
            return {
              matchState: publicStateFor(state, row),
              idempotent: true,
              recentEvents: recentEventsFrom(state, row.matchId),
            };
          }

          if (row.friendTableId || row.status !== "waiting") {
            throw new LudoMatchNotJoinableError("Match is not accepting new players");
          }
          const playersBefore = state.players.filter((p) => p.matchId === row.matchId);
          if (playersBefore.some((p) => p.subject === input.subject)) {
            throw new LudoMatchNotJoinableError(`Subject already joined: ${input.subject}`);
          }
          if (playersBefore.length >= row.seatCount) {
            throw new LudoMatchNotJoinableError("Match is already full");
          }

          const now = new Date().toISOString();
          const seat = playersBefore.length;
          // Every seat gets a human-like persona (`bot-policy.md`), deterministic per match
          // and seat so a retried join shows the same name, and so human and bot seats look alike.
          const persona = seatPersonaFor(
            row.matchId,
            seat,
            playersBefore,
            row.matchOrigin === "room" && input.bot === undefined ? input.profileName : null,
          );
          state.players.push({
            matchId: row.matchId,
            environment,
            seat,
            subject: input.subject,
            isBot: input.bot !== undefined,
            botDifficulty: input.bot?.difficulty ?? null,
            displayNameCache: persona.name,
            persona,
            connectedAt: now,
            missCount: 0,
          });
          if (input.bot) {
            queueTelemetry(state, {
              event: "bot_filled",
              gameId: LUDO_GAME_ID,
              matchId: row.matchId,
              subjectKind: "bot",
              ...(input.bot.waitedMs === undefined ? {} : { valueMs: input.bot.waitedMs }),
              meta: { environment, seat },
            });
          }

          if (seat + 1 === row.seatCount) {
            row.status = "active";
            row.phase = "awaiting_roll";
            row.currentTurnSeat = 0;
            // Seat 0 learns the match started only on its next poll, so its
            // first turn gets extra time (see `computeFirstTurnDeadline`).
            row.turnDeadlineAt = computeFirstTurnDeadline(now);
            row.revision += 1;
            row.updatedAt = now;
          }

          state.commands.push({
            matchId: row.matchId,
            environment,
            idempotencyKey: input.idempotencyKey,
            commandType: "join_match",
            resultSummary: { seat },
            createdAt: now,
          });

          return {
            matchState: publicStateFor(state, row),
            idempotent: false,
            recentEvents: recentEventsFrom(state, row.matchId),
          };
        },
        ludoMatchRosterScope(input.matchId),
      ),
    );
    await publishMatchView(
      store,
      environment,
      result.matchState,
      dependencies,
      result.recentEvents,
    );
    return { matchState: result.matchState, idempotent: result.idempotent };
  } catch (cause) {
    // Refund only when the subject really ended up unseated: a concurrent
    // join (same idempotency key) can seat them while this call loses the
    // revision race, and refunding then would let them play for free while
    // the escrow pot still counts their fee (ludo-e2e r3 review B2).
    if (coinEntry !== null && !(await isSubjectSeated(store, environment, input))) {
      await rollbackCoinStakeEntry(
        dependencies,
        environment,
        input.matchId,
        input.subject,
        coinEntry.fee,
        coinEntry.attempt,
      );
    }
    throw cause;
  }
}

/** Whether `input.subject` holds a seat in `input.matchId`. An unreadable
 * store answers `true`, so a failed check never refunds a fee that may
 * still be backing a seat (the ledger row stays for reconciliation). */
async function isSubjectSeated(
  store: LudoStore,
  environment: LudoEnvironment,
  input: JoinMatchInput,
): Promise<boolean> {
  try {
    return await store.read(
      environment,
      async (state) =>
        state.players.some((p) => p.matchId === input.matchId && p.subject === input.subject),
      ludoMatchRosterScope(input.matchId),
    );
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "ludo_coin_entry_rollback_unverified",
        environment,
        match_id: input.matchId,
        message: (error instanceof Error ? error.message : String(error)).slice(0, 500),
      }),
    );
    return true;
  }
}

/**
 * Applies a gameplay/roster command to an existing match: `roll_dice` and
 * `move_token` run the engine transition; `join_match` delegates to
 * `joinMatch`; `claim_timeout` (task 19) and `surrender` live in
 * `seat-commands.ts`. `create_match`/`rematch` are out of scope (created
 * matches go through `createMatch` directly) and are rejected with
 * `ludo_invalid_command`.
 */
export async function processCommand(
  store: LudoStore,
  environment: LudoEnvironment,
  subject: string,
  command: LudoCommand,
  dependencies: LudoServiceDependencies = {},
): Promise<LudoCommandResult> {
  switch (command.type) {
    case "join_match":
      return joinMatch(
        store,
        environment,
        {
          subject,
          matchId: command.matchId,
          idempotencyKey: command.idempotencyKey,
        },
        dependencies,
      );
    case "roll_dice": {
      const diceSource = dependencies.diceSource ?? new CsprngDiceSource();
      return applyGameplayCommand(
        store,
        environment,
        subject,
        command.matchId,
        command.idempotencyKey,
        "roll_dice",
        (matchState, state) => {
          if (matchState.phase !== "awaitingRoll") {
            throw new LudoWrongPhaseError("The match is not awaiting a roll");
          }
          // DEBUG/STAGING-ONLY: an admin-queued scripted die (see
          // `debug-dice.ts`) wins over the normal source; it is popped
          // inside this very transaction and never consumed in production.
          const result = rollDice(
            matchState,
            new ScriptedFirstDiceSource(
              state,
              environment,
              command.matchId,
              new Date().toISOString(),
              diceSource,
            ),
          );
          return {
            next: result.state,
            events: result.events,
            resultSummary: { roll: result.roll },
          };
        },
        dependencies,
      );
    }
    case "move_token":
      return applyGameplayCommand(
        store,
        environment,
        subject,
        command.matchId,
        command.idempotencyKey,
        "move_token",
        (matchState) => {
          if (matchState.phase !== "awaitingMove") {
            throw new LudoWrongPhaseError("The match is not awaiting a move");
          }
          try {
            const result = applyMove(matchState, command.tokenId);
            return {
              next: result.state,
              events: result.events,
              resultSummary: { tokenId: command.tokenId },
            };
          } catch (cause) {
            throw new LudoIllegalMoveError(cause instanceof Error ? cause.message : undefined);
          }
        },
        dependencies,
      );
    case "reclaim_seat":
      return reclaimSeat(
        store,
        environment,
        subject,
        command.matchId,
        command.idempotencyKey,
        dependencies,
      );
    case "claim_timeout":
    case "surrender": {
      const run = command.type === "surrender" ? surrenderMatch : claimTimeout;
      return run(
        store,
        environment,
        subject,
        command.matchId,
        command.idempotencyKey,
        dependencies,
      );
    }
    default:
      throw new LudoError(
        422,
        "ludo_invalid_command",
        `Command type is not supported by processCommand: ${command.type}`,
      );
  }
}

interface EngineTransition {
  next: EngineMatchState;
  events: readonly LudoReplayEvent[];
  resultSummary: Record<string, unknown>;
}

/**
 * Shared transaction body for `roll_dice`/`move_token`: idempotency
 * short-circuit, seat-ownership/turn/status validation, reconstructing the
 * current engine state, running `apply` (which itself validates phase and
 * throws before touching `state` on any rejection), then persisting the
 * resulting events and cached scalar fields.
 */
async function applyGameplayCommand(
  store: LudoStore,
  environment: LudoEnvironment,
  subject: string,
  matchId: string,
  idempotencyKey: string,
  commandType: "roll_dice" | "move_token",
  apply: (matchState: EngineMatchState, state: LudoState) => EngineTransition,
  dependencies: LudoServiceDependencies = {},
): Promise<LudoCommandResult> {
  const result = await retryOnMatchConflict(() =>
    store.transact(
      environment,
      async (state) => {
        const row = state.matches.find((m) => m.matchId === matchId);
        if (!row) throw new LudoMatchNotFoundError(matchId);

        // Lazy enforcement (task 19): before anything else, resolve any turn
        // that has already timed out — including, potentially, the very turn
        // this command is trying to act on — and play any bot turns that are
        // due (bot-mover.ts), so this command sees the up-to-date turn order.
        const now = new Date().toISOString();
        const allPlayerRows = state.players.filter((p) => p.matchId === matchId);
        const seatRow = allPlayerRows.find((p) => p.subject === subject);
        if (row.friendTableId && seatRow) detectAbsence(row, allPlayerRows, now);
        if (!seatRow?.isBot || row.currentTurnSeat !== seatRow.seat) {
          applyLazyUpdates(state, row, allPlayerRows, now, dependencies.diceSource);
        }

        const existingCommand = state.commands.find(
          (c) => c.matchId === matchId && c.idempotencyKey === idempotencyKey,
        );
        if (existingCommand) {
          if (existingCommand.commandType !== commandType) throw new LudoIdempotencyConflictError();
          return {
            matchState: publicStateFor(state, row),
            idempotent: true,
            recentEvents: recentEventsFrom(state, row.matchId),
          };
        }

        const seat = seatRow?.seat;
        if (seat === undefined) throw new LudoForbiddenSeatError();
        if (row.status !== "active") throw new LudoWrongPhaseError("The match is not active");
        if (row.friendPause?.away.length) {
          return {
            paused: true,
            matchState: publicStateFor(state, row),
            idempotent: false,
            recentEvents: recentEventsFrom(state, matchId),
          };
        }
        if (row.currentTurnSeat !== seat) throw new LudoWrongTurnError();
        if (seatRow && seatRow.missCount >= LUDO_FORFEIT_MISS_THRESHOLD) {
          throw new LudoWrongTurnError();
        }

        const matchState = reconstructEngineState(row, allPlayerRows, state.events);
        if (seatRow?.isBot && !canReclaim(state, row, seatRow, matchState.winnerOrder))
          throw new LudoForbiddenSeatError();
        const transition = apply(matchState, state);
        if (seatRow?.isBot) {
          restoreHuman(seatRow);
          if (row.friendTableId) returnSeat(row, seat, now);
        }
        if (row.friendTableId) {
          const p = presence(row);
          p.seen[seat] = Date.parse(now);
          p.answerBy = null;
        }
        const { forfeited, surrendered } = seatExits(state.events, matchId);
        const { next, events } = withSurrenderRules(
          transition.next,
          transition.events,
          surrendered,
          forfeited,
        );
        const { resultSummary } = transition;

        appendEvents(state, row, events, now);
        row.phase = ENGINE_PHASE_TO_WIRE[next.phase];
        row.currentTurnSeat = next.players[next.currentPlayerIndex].seat;
        row.sixStreak = next.consecutiveSixes;
        if (row.friendPause) row.friendPause.placed = [...next.winnerOrder];
        if (next.phase === "finished") {
          row.status = "finished";
          row.turnDeadlineAt = null;
        } else {
          row.turnDeadlineAt = row.friendTableId ? null : computeTurnDeadline(now);
        }
        row.revision += 1;
        row.updatedAt = now;
        // The acting seat just took a legal action within its deadline, so its
        // consecutive-miss streak resets (see timeout.ts's forfeit threshold).
        if (seatRow) seatRow.missCount = 0;

        state.commands.push({
          matchId,
          environment,
          idempotencyKey,
          commandType,
          resultSummary,
          createdAt: now,
        });

        return {
          matchState: publicStateFor(state, row),
          idempotent: false,
          recentEvents: recentEventsFrom(state, row.matchId),
        };
      },
      ludoMatchScope(matchId),
    ),
  );
  await settleCoinStakeMatch(store, environment, result.matchState, dependencies);
  await publishMatchView(store, environment, result.matchState, dependencies, result.recentEvents);
  if ("paused" in result) throw new LudoWrongPhaseError("The table is paused.");
  return { matchState: result.matchState, idempotent: result.idempotent };
}
