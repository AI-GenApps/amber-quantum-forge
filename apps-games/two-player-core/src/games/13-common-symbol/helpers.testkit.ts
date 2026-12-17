import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import { commonSymbols } from "./deal";
import { core } from "./index";
import type { SymbolState, TapAction } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

export const fresh = (seed = 1): SymbolState =>
  core.init({
    seed,
    options: {},
    rng: makeRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

export const tap = (state: SymbolState, seat: Seat, symbol: number): SymbolState =>
  core.apply(state, seat, { type: "tap", symbol }, { rng: makeRng(0) });

/** Runs `steps` fixed steps (a stream of the same rng, as the runner does). */
export const wait = (state: SymbolState, steps: number, seed = 5): SymbolState => {
  const rng = makeRng(seed);
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, { rng }) ?? next;
  return next;
};

export const shared = (state: SymbolState): number => state.deal.shared;

/** A symbol on the seat's card that is not the shared one. */
export const wrongFor = (state: SymbolState, seat: Seat): number => {
  const other = state.deal.cards[seat].find((p) => p.symbol !== state.deal.shared);
  if (!other) throw new Error("no wrong symbol");
  return other.symbol;
};

export const intersection = (state: SymbolState): number[] =>
  commonSymbols(state.deal.cards.p1, state.deal.cards.p2);

/** `seat` takes the open deal, then the result runs out and the next deal opens. */
export const win = (state: SymbolState, seat: Seat, seed = 5): SymbolState =>
  wait(tap(state, seat, shared(state)), 48, seed);

export const tapAction = (symbol: number): TapAction => ({ type: "tap", symbol });
