import type { Seat } from "../../match/seats";
import { restingBall } from "./ball";
import { core } from "./index";
import { startHoops } from "./rules";
import type { Ball, HoopsAction, HoopsState, Player } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

/** A fresh game with `firstSeat` holding the ball (the real start tosses a coin for it). */
export const fresh = (seed = 1, firstSeat: Seat = "p1"): HoopsState =>
  startHoops(createRng(seed), firstSeat);

export const act = (state: HoopsState, seat: Seat, action: HoopsAction, seed = 0): HoopsState =>
  core.apply(state, seat, action, { rng: createRng(seed) });

/** Steps the round `steps` times, or until it is over. */
export const wait = (state: HoopsState, steps: number, seed = 0): HoopsState => {
  const context = { rng: createRng(seed) };
  let next = state;
  for (let i = 0; i < steps && core.outcome(next) === null; i += 1) {
    next = core.step?.(next, context) ?? next;
  }
  return next;
};

/** A live ball loose at (x, y) in the court frame. */
export const loose = (state: HoopsState, ball: Partial<Ball>): HoopsState => ({
  ...state,
  phase: "play",
  ball: { ...restingBall(50, 140), ...ball },
});

export const withPlayer = (state: HoopsState, seat: Seat, player: Partial<Player>): HoopsState => ({
  ...state,
  players: { ...state.players, [seat]: { ...state.players[seat], ...player } },
});

/** Seat `seat` carries the ball at its own position. */
export const carrying = (state: HoopsState, seat: Seat): HoopsState => ({
  ...state,
  phase: "play",
  ball: {
    ...restingBall(state.players[seat].x, state.players[seat].y),
    z: 6,
    holder: seat,
  },
});
