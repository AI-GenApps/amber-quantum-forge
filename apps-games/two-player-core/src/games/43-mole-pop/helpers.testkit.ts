import type { Seat } from "../../match/seats";
import { core, type MoleState } from "./index";
import type { Mole } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): MoleState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

export const wait = (state: MoleState, steps: number, seed = 5): MoleState => {
  const context = { rng: createRng(seed) };
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

export const tap = (state: MoleState, seat: Seat, hole: number): MoleState =>
  core.apply(state, seat, { type: "tap", hole }, { rng: createRng(0) });

/** A state with the given moles up in both halves (same id, hole and kind), born at step 0. */
export const withMoles = (
  specs: readonly { hole: number; kind: "mine" | "rival"; life?: number }[],
  tick = 10,
): MoleState => {
  const moles: Mole[] = specs.map((spec, id) => ({
    id,
    hole: spec.hole,
    kind: spec.kind,
    bornAt: 0,
    life: spec.life ?? 72,
    hitAt: null,
  }));
  return { ...fresh(), tick, nextWave: 1000, born: moles.length, moles: { p1: moles, p2: moles } };
};
