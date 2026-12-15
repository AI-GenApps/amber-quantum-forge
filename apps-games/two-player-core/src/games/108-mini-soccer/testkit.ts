import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import { miniSoccerCore as core } from "./index";
import type { Mover, SoccerAction, SoccerState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

export const fresh = (seed = 1, firstSeat: Seat = "p1"): SoccerState =>
  core.init({ seed, options: {}, rng: makeRng(seed), firstSeat, mode: "friend", level: null });

const context = { rng: makeRng(1) };

export const wait = (state: SoccerState, steps: number): SoccerState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

export const send = (state: SoccerState, seat: Seat, action: SoccerAction): SoccerState =>
  core.apply(state, seat, action, context);

export const steer = (seat: Seat, x: number, y: number): SoccerAction => ({
  type: "steer",
  seat,
  x,
  y,
});

export const release = (seat: Seat): SoccerAction => ({ type: "release", seat });

/** A state with the ball placed by hand (still, unless a velocity is given). */
export const withBall = (state: SoccerState, ball: Partial<Mover>): SoccerState => ({
  ...state,
  ball: { ...state.ball, vx: 0, vy: 0, ...ball },
});

/** A state with a seat's field player placed by hand. */
export const withField = (state: SoccerState, seat: Seat, field: Partial<Mover>): SoccerState => ({
  ...state,
  teams: {
    ...state.teams,
    [seat]: { ...state.teams[seat], field: { ...state.teams[seat].field, ...field } },
  },
});
