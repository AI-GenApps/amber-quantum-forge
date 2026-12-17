import { applyHop, type CheckersAction, type CheckersState, hopsFor } from "./rules";

/** A whole turn: the hops of one step or of a jump chain, and the position after them. */
export interface Turn<S extends CheckersState = CheckersState> {
  readonly hops: readonly CheckersAction[];
  /** The position once the turn is over (not settled: `winner` stays null, see `applyHop`). */
  readonly after: S;
}

const cache = new WeakMap<CheckersState, readonly Turn[]>();

/**
 * Every whole turn the seat to move may play, a jump chain expanded into one turn. Mid-chain it
 * lists only the ways to finish the chain. Captures only appear when one exists (forced capture).
 * Results are remembered per state object, so a search that asks twice pays once.
 */
export const turnsOf = <S extends CheckersState>(state: S): readonly Turn<S>[] => {
  const known = cache.get(state);
  if (known) return known as readonly Turn<S>[];
  const turns: Turn<S>[] = [];
  const extend = (at: S, prefix: readonly CheckersAction[]): void => {
    for (const hop of hopsFor(at, state.turn)) {
      const next = applyHop(at, hop, false);
      const hops = [...prefix, hop];
      if (next.chain !== null) extend(next, hops);
      else turns.push({ hops, after: next });
    }
  };
  extend(state, []);
  cache.set(state, turns);
  return turns;
};
