import type { Rng } from "@web-games/kit";
import { type Deck, stackedDeck } from "../../kits/card";
import type { Seat } from "../../match/seats";
import {
  type Card,
  type ChaseAction,
  type ChaseState,
  createCardChaseCore,
  type Pawns,
} from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);
export const core = createCardChaseCore();

export const step = (steps: number): Card => ({ kind: "step", steps });
export const BACK: Card = { kind: "back" };
export const SWAP: Card = { kind: "swap" };
export const LAUNCH: Card = { kind: "launch" };

export const fresh = (seed = 1, firstSeat: Seat = "p1"): ChaseState =>
  core.init({ seed, options: {}, rng: makeRng(seed), firstSeat, mode: "friend", level: null });

export const pawnsOf = (p1: readonly number[], p2: readonly number[]): Pawns => ({ p1, p2 });

/** A state where `seat` holds `card` and must move (the draw already happened). */
export const holding = (
  card: Card,
  pawns: Pawns,
  seat: Seat = "p1",
  extra: Partial<ChaseState> = {},
): ChaseState => ({
  ...fresh(1, seat),
  turn: seat,
  phase: "move",
  shown: card,
  shownBy: seat,
  pawns,
  ...extra,
});

/** A state where `seat` must draw next from a deck stacked in the given order. */
export const drawing = (
  top: readonly Card[],
  pawns: Pawns,
  seat: Seat = "p1",
  extra: Partial<ChaseState> = {},
): ChaseState => ({
  ...fresh(1, seat),
  turn: seat,
  pawns,
  deck: stackedDeck(top) as Deck<Card>,
  ...extra,
});

export const act = (state: ChaseState, seat: Seat, action: ChaseAction, seed = 1): ChaseState => {
  if (!core.isLegal(state, seat, action)) throw new Error(`illegal ${JSON.stringify(action)}`);
  return core.apply(state, seat, action, { rng: makeRng(seed) });
};

export const HOME = 45;
