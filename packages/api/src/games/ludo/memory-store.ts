import { MemoryMatchScheduler } from "../match/memory-scheduler";
import { MemoryMatchTelemetry } from "../match/memory-telemetry";
import { createKeyedWindowLimiter } from "../match/rate-limit";
import type { LudoEnvironment } from "./contracts";
import { tableAttemptLimit } from "./friends-table-limits";
import { endsOfRounds, finishRound } from "./friends-table-store";
import { deriveSideEffects } from "./side-effects";
import {
  cloneLudoState,
  emptyLudoState,
  isCommandInScope,
  isDebugDiceInScope,
  isMatchRowInScope,
  isRoomInScope,
  isTicketInScope,
  type LudoLockResult,
  type LudoState,
  type LudoStateScope,
  type LudoStore,
  seatedMatchIdsIn,
} from "./store";

/** `scope` with its `seatedIn` request resolved against `state` (the
 * in-memory twin of `DrizzleLudoStore`'s subject-index lookup). */
function resolveScope(
  state: LudoState,
  scope: LudoStateScope | undefined,
): LudoStateScope | undefined {
  if (!scope?.seatedIn) return scope;
  return { ...scope, seatedMatchIds: seatedMatchIdsIn(state, scope.seatedIn) };
}

function tableInScope(t: NonNullable<LudoState["friendTables"]>[number], scope: LudoStateScope) {
  const lookup = scope.friends;
  if (t.matchId && scope.matchIds.includes(t.matchId)) return true;
  if (!lookup) return false;
  if (
    lookup.admit &&
    t.members.some(
      (m) => m.subject === lookup.admit && (t.owner === lookup.admit || m.status === "pending"),
    )
  )
    return true;
  if ("id" in lookup) return t.id === lookup.id;
  if ("code" in lookup) return t.code === lookup.code;
  return t.members.some((m) => m.subject === lookup.subject);
}
/** The view of `state` a scoped operation sees, exactly like
 * `DrizzleLudoStore`: only the scoped matches' events, commands (plus
 * commands named by `commandKeys`) and debug-dice rows, and with
 * `matchRowsOnly` only the scoped matches' match/player/ticket/room rows. */
function scopedView(state: LudoState, scope: LudoStateScope | undefined): LudoState {
  const clone = cloneLudoState(state);
  if (!scope) return clone;
  const inScope = new Set(scope.matchIds);
  return {
    ...clone,
    ...(clone.friendTables
      ? { friendTables: clone.friendTables.filter((t) => tableInScope(t, scope)) }
      : {}),
    matches: clone.matches.filter((m) => isMatchRowInScope(scope, m.matchId)),
    players: clone.players.filter((p) => isMatchRowInScope(scope, p.matchId)),
    matchmakingTickets: clone.matchmakingTickets.filter((t) => isTicketInScope(scope, t)),
    rooms: clone.rooms.filter((r) => isRoomInScope(scope, r)),
    events: clone.events.filter((e) => inScope.has(e.matchId)),
    commands: clone.commands.filter((c) => isCommandInScope(scope, c)),
    debugDice: (clone.debugDice ?? []).filter((d) => isDebugDiceInScope(scope, d)),
  };
}

/** Rows of `original` the scoped operation never saw, followed by every row
 * of `working` (which wins on a key collision). */
function keepUnseen<T>(
  original: readonly T[],
  working: readonly T[],
  seen: (row: T) => boolean,
  key: (row: T) => string,
): T[] {
  const workingKeys = new Set(working.map(key));
  return [...original.filter((row) => !seen(row) && !workingKeys.has(key(row))), ...working];
}

/** Folds a scoped working state back into the full one: out-of-scope
 * rows are kept untouched, everything the operation saw (or added) comes
 * from `working`. */
function mergeScoped(original: LudoState, working: LudoState, scope: LudoStateScope): LudoState {
  const inScope = new Set(scope.matchIds);
  const eventKey = (e: { matchId: string; sequence: number }) => `${e.matchId}\u0000${e.sequence}`;
  const commandKey = (c: { matchId: string; idempotencyKey: string }) =>
    `${c.matchId}\u0000${c.idempotencyKey}`;
  const keptEvents = original.events.filter((e) => !inScope.has(e.matchId));
  const keptEventKeys = new Set(keptEvents.map(eventKey));
  const keptCommands = original.commands.filter((c) => !isCommandInScope(scope, c));
  const keptCommandKeys = new Set(keptCommands.map(commandKey));
  const keptDice = (original.debugDice ?? []).filter((d) => !isDebugDiceInScope(scope, d));
  const workingDice = working.debugDice ?? [];
  const workingDiceIds = new Set(workingDice.map((d) => d.matchId));
  return {
    ...working,
    ...(working.friendTables
      ? {
          friendTables: keepUnseen(
            original.friendTables ?? [],
            working.friendTables,
            (t) => tableInScope(t, scope),
            (t) => t.id,
          ),
        }
      : {}),
    matches: keepUnseen(
      original.matches,
      working.matches,
      (m) => isMatchRowInScope(scope, m.matchId),
      (m) => m.matchId,
    ),
    players: keepUnseen(
      original.players,
      working.players,
      (p) => isMatchRowInScope(scope, p.matchId),
      (p) => `${p.matchId}\u0000${p.seat}`,
    ),
    matchmakingTickets: keepUnseen(
      original.matchmakingTickets,
      working.matchmakingTickets,
      (t) => isTicketInScope(scope, t),
      (t) => t.ticketId,
    ),
    rooms: keepUnseen(
      original.rooms,
      working.rooms,
      (r) => isRoomInScope(scope, r),
      (r) => r.roomCode,
    ),
    // Append-only, as in Drizzle's `onConflictDoNothing`: an existing row wins.
    events: [...keptEvents, ...working.events.filter((e) => !keptEventKeys.has(eventKey(e)))],
    commands: [
      ...keptCommands,
      ...working.commands.filter((c) => !keptCommandKeys.has(commandKey(c))),
    ],
    debugDice: [...keptDice.filter((d) => !workingDiceIds.has(d.matchId)), ...workingDice],
  };
}

/**
 * In-process store keyed by environment, matching
 * `merge-relay/memory-store.ts`'s concurrency-safe read/transact pattern:
 * a single-flight promise tail per environment serializes concurrent
 * `transact` calls against the same scope while `read` never blocks on it.
 */
export class InMemoryLudoStore implements LudoStore {
  private readonly attempts = createKeyedWindowLimiter(tableAttemptLimit, 60000);
  async takeTableAttempt(env: LudoEnvironment, subject: string) {
    return this.attempts.take(env + ":" + subject, Date.now());
  }
  private readonly states = new Map<LudoEnvironment, LudoState>();
  private readonly tails = new Map<LudoEnvironment, Promise<void>>();
  private readonly heldLocks = new Set<string>();
  /** The deadline rows and telemetry the committed operations produced (the in-memory twin of
   * what `DrizzleLudoStore` writes inside its transactions). Tests assert against them. */
  readonly deadlines = new MemoryMatchScheduler();
  readonly telemetry = new MemoryMatchTelemetry();

  constructor(initial?: Partial<Record<LudoEnvironment, LudoState>>) {
    for (const environment of ["debug", "staging", "production"] as const) {
      const state = initial?.[environment];
      if (state) this.states.set(environment, cloneLudoState(state));
    }
  }

  async read<T>(
    environment: LudoEnvironment,
    operation: (state: LudoState) => Promise<T>,
    scope?: LudoStateScope,
  ): Promise<T> {
    const state = this.states.get(environment) ?? emptyLudoState();
    return operation(scopedView(state, resolveScope(state, scope)));
  }

  async transact<T>(
    environment: LudoEnvironment,
    operation: (state: LudoState) => Promise<T>,
    scope?: LudoStateScope,
  ): Promise<T> {
    const previous = this.tails.get(environment) ?? Promise.resolve();
    let result!: T;
    const current = previous
      .then(
        () => undefined,
        () => undefined,
      )
      .then(async () => {
        const original = this.states.get(environment) ?? emptyLudoState();
        const resolved = resolveScope(original, scope);
        const working = scopedView(original, resolved);
        const before = cloneLudoState(working);
        result = await operation(working);
        for (const m of endsOfRounds(before, working)) {
          const table = working.friendTables?.find((t) => t.id === m.friendTableId);
          if (table) finishRound(table, working);
        }
        const effects = deriveSideEffects(environment, before, working);
        delete working.outbox;
        for (const op of effects.deadlines) {
          if (op.op === "upsert") await this.deadlines.upsert(null, op.ref);
          else await this.deadlines.clear(null, op.key);
        }
        for (const event of effects.telemetry) await this.telemetry.record(null, event);
        this.states.set(environment, resolved ? mergeScoped(original, working, resolved) : working);
      });
    const tail: Promise<void> = current.then(() => undefined).catch(() => Promise.resolve());
    this.tails.set(environment, tail);
    await current;
    if (this.tails.get(environment) === tail) this.tails.delete(environment);
    return result;
  }

  /** In-process equivalent of the Postgres try-advisory-lock: a held-key
   * set, so tests observe the same "second caller is turned away"
   * behavior as production. */
  async tryWithLock<T>(
    environment: LudoEnvironment,
    name: string,
    operation: () => Promise<T>,
  ): Promise<LudoLockResult<T>> {
    const key = `${environment}:${name}`;
    if (this.heldLocks.has(key)) return { acquired: false };
    this.heldLocks.add(key);
    try {
      return { acquired: true, value: await operation() };
    } finally {
      this.heldLocks.delete(key);
    }
  }

  snapshot(environment: LudoEnvironment): LudoState {
    return cloneLudoState(this.states.get(environment) ?? emptyLudoState());
  }
}
