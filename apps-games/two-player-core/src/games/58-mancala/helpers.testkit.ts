import type { PerSeat, Seat } from "../../match/seats";
import { core, type MancalaState } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (firstSeat: Seat = "p1", seed = 1): MancalaState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

/** A position from explicit rows and stores. */
export const position = (
  p1: readonly number[],
  p2: readonly number[],
  turn: Seat = "p1",
  stores: PerSeat<number> = { p1: 0, p2: 0 },
): MancalaState => ({ ...fresh(turn), pits: { p1, p2 }, stores, turn });

export const move = (state: MancalaState, pit: number, seat: Seat = state.turn): MancalaState =>
  core.apply(state, seat, { pit }, { rng: createRng(0) });

export const total = (state: MancalaState): number =>
  state.pits.p1.reduce((a, b) => a + b, 0) +
  state.pits.p2.reduce((a, b) => a + b, 0) +
  state.stores.p1 +
  state.stores.p2;
