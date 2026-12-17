import type { Seat } from "../../match/seats";
import { core, type IceAction, type IceState } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1, options: Record<string, unknown> = {}): IceState =>
  core.init({
    seed,
    options,
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

export const send = (state: IceState, seat: Seat, action: IceAction): IceState =>
  core.apply(state, seat, action, { rng: createRng(0) });

export const steer = (state: IceState, seat: Seat, x: number, y: number): IceState =>
  send(state, seat, { type: "steer", seat, x, y });

export const release = (state: IceState, seat: Seat): IceState =>
  send(state, seat, { type: "release", seat });

export const wait = (state: IceState, steps: number, seed = 0): IceState => {
  const rng = createRng(seed);
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, { rng }) ?? next;
  return next;
};

/** A state with the birds put where a test wants them (world frame). */
export const place = (
  state: IceState,
  p1: Partial<IceState["birds"]["p1"]>,
  p2: Partial<IceState["birds"]["p2"]> = {},
): IceState => ({
  ...state,
  birds: { p1: { ...state.birds.p1, ...p1 }, p2: { ...state.birds.p2, ...p2 } },
});

/** A state with the fish put where a test wants them. */
export const withFish = (state: IceState, fish: IceState["fish"]): IceState => ({
  ...state,
  fish,
  pending: [],
});
