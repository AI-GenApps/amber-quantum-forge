import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import { tankDuelCore as core } from "./index";
import type { Shell, Tank, TankAction, TankState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

export const fresh = (seed = 1, options: Record<string, unknown> = {}): TankState =>
  core.init({
    seed,
    options,
    rng: makeRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

const context = { rng: makeRng(1) };

export const wait = (state: TankState, steps: number): TankState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

export const send = (state: TankState, seat: Seat, action: TankAction): TankState =>
  core.apply(state, seat, action, context);

/** A state with one tank changed by hand. */
export const place = (state: TankState, seat: Seat, tank: Partial<Tank>): TankState => ({
  ...state,
  tanks: { ...state.tanks, [seat]: { ...state.tanks[seat], ...tank } },
});

export const shell = (owner: Seat, x: number, y: number, vx: number, vy: number): Shell => ({
  x,
  y,
  vx,
  vy,
  owner,
  left: 110,
});
