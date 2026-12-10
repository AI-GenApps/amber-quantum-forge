import type { LudoEnvironment } from "./contracts";
import {
  cloneLudoState,
  emptyLudoState,
  type LudoLockResult,
  type LudoState,
  type LudoStateScope,
  type LudoStore,
} from "./store";

/** The view of `state` a scoped operation sees: only the scoped matches'
 * events, commands and debug-dice rows, exactly like `DrizzleLudoStore`. */
function scopedView(state: LudoState, scope: LudoStateScope | undefined): LudoState {
  const clone = cloneLudoState(state);
  if (!scope) return clone;
  const inScope = new Set(scope.matchIds);
  return {
    ...clone,
    events: clone.events.filter((e) => inScope.has(e.matchId)),
    commands: clone.commands.filter((c) => inScope.has(c.matchId)),
    debugDice: (clone.debugDice ?? []).filter((d) => inScope.has(d.matchId)),
  };
}

/** Folds a scoped working state back into the full one: out-of-scope
 * events/commands/debug-dice rows are kept untouched, everything the
 * operation saw (or added) comes from `working`. */
function mergeScoped(original: LudoState, working: LudoState, scope: LudoStateScope): LudoState {
  const inScope = new Set(scope.matchIds);
  const eventKey = (e: { matchId: string; sequence: number }) => `${e.matchId}\u0000${e.sequence}`;
  const commandKey = (c: { matchId: string; idempotencyKey: string }) =>
    `${c.matchId}\u0000${c.idempotencyKey}`;
  const keptEvents = original.events.filter((e) => !inScope.has(e.matchId));
  const keptEventKeys = new Set(keptEvents.map(eventKey));
  const keptCommands = original.commands.filter((c) => !inScope.has(c.matchId));
  const keptCommandKeys = new Set(keptCommands.map(commandKey));
  const keptDice = (original.debugDice ?? []).filter((d) => !inScope.has(d.matchId));
  const workingDice = working.debugDice ?? [];
  const workingDiceIds = new Set(workingDice.map((d) => d.matchId));
  return {
    ...working,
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
  private readonly states = new Map<LudoEnvironment, LudoState>();
  private readonly tails = new Map<LudoEnvironment, Promise<void>>();
  private readonly heldLocks = new Set<string>();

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
    return operation(scopedView(state, scope));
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
        const working = scopedView(original, scope);
        result = await operation(working);
        this.states.set(environment, scope ? mergeScoped(original, working, scope) : working);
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
