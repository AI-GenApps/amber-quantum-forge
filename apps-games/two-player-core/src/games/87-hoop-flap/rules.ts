import type { Rng } from "@web-games/kit";
import type { PerSeat, Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import { stepBall } from "./physics";
import { generateSpots, ringX } from "./ring";
import {
  BASKETS_TO_WIN,
  COURT_H,
  COURT_W,
  type Court,
  DRIFT_SPEED,
  FLAP_SPEED,
  type FlapAction,
  type HoopState,
  type HoopView,
  RESPAWN_STEPS,
  RING_HALF_WIDTH,
  ROUND_CAP,
  type Spot,
  SWAY_FROM,
} from "./types";

const startCourt = (direction: 1 | -1): Court => ({
  ball: { x: COURT_W / 2, y: COURT_H / 2, vx: DRIFT_SPEED * direction, vy: 0 },
  baskets: 0,
  respawn: 0,
  age: 0,
  lastOffset: 0,
});

/** Both balls start in the middle of the court at the same height, drifting the same way. */
export const initHoop = (rng: Rng): HoopState => {
  const direction = rng.chance(0.5) ? 1 : -1;
  return {
    tick: 0,
    spots: generateSpots(rng),
    courts: { p1: startCourt(direction), p2: startCourt(direction) },
    winner: null,
  };
};

const isFlap = (action: unknown): action is FlapAction =>
  typeof action === "object" && action !== null && (action as FlapAction).type === "flap";

export const isLegalFlap = (state: HoopState, _seat: Seat, action: FlapAction): boolean =>
  isFlap(action) && state.winner === null;

export const applyFlap = (state: HoopState, seat: Seat, action: FlapAction): HoopState => {
  if (!isLegalFlap(state, seat, action)) throw new Error(`hoop flap: ${seat} cannot flap now`);
  const court = state.courts[seat];
  const courts = { ...state.courts, [seat]: { ...court, ball: { ...court.ball, vy: FLAP_SPEED } } };
  return { ...state, courts };
};

/** The spot of the ring that is up (or about to appear) in a court. */
export const spotOf = (state: HoopState, court: Court): Spot => {
  const spot = state.spots[Math.min(court.baskets, state.spots.length - 1)];
  if (!spot) throw new Error("hoop flap: the ring sequence is empty");
  return spot;
};

/** One seat for one step: the ring timer, the ball, and a basket when the ball drops through. */
const stepCourt = (state: HoopState, court: Court): Court => {
  const spot = spotOf(state, court);
  const ringUp = court.respawn === 0;
  const age = court.age + 1;
  const respawn = Math.max(0, court.respawn - 1);
  const ball = stepBall(court.ball);
  const x = ringX(spot.x, age, court.baskets);
  const crossed = ringUp && court.ball.y < spot.y && ball.y >= spot.y && ball.vy > 0;
  const offset = Math.abs(ball.x - x);
  if (crossed && offset <= RING_HALF_WIDTH) {
    return { ball, baskets: court.baskets + 1, respawn: RESPAWN_STEPS, age: 0, lastOffset: offset };
  }
  return { ...court, ball, respawn, age: ringUp ? age : 0 };
};

const guardWinner = (baskets: PerSeat<number>): Seat | "draw" =>
  baskets.p1 === baskets.p2 ? "draw" : baskets.p1 > baskets.p2 ? "p1" : "p2";

/** When both seats score their 10th basket in one step, the cleaner pass (nearer the centre) wins. */
const raceWinner = (courts: PerSeat<Court>): Seat | null => {
  const done1 = courts.p1.baskets >= BASKETS_TO_WIN;
  const done2 = courts.p2.baskets >= BASKETS_TO_WIN;
  if (done1 && done2) return courts.p2.lastOffset < courts.p1.lastOffset ? "p2" : "p1";
  return done1 ? "p1" : done2 ? "p2" : null;
};

/** One fixed step for both courts. The match ends at 10 baskets or at the 150 s guard. */
export const stepHoop = (state: HoopState): HoopState => {
  if (state.winner !== null) return state;
  const tick = state.tick + 1;
  const courts = { p1: stepCourt(state, state.courts.p1), p2: stepCourt(state, state.courts.p2) };
  const baskets = { p1: courts.p1.baskets, p2: courts.p2.baskets };
  const winner = raceWinner(courts) ?? (tick >= ROUND_CAP ? guardWinner(baskets) : null);
  return { ...state, tick, courts, winner };
};

export const outcomeOf = (state: HoopState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const scoreOf = (state: HoopState): PerSeat<number> => ({
  p1: state.courts.p1.baskets,
  p2: state.courts.p2.baskets,
});

export const viewOf = (state: HoopState, seat: Seat): HoopView => {
  const court = state.courts[seat];
  const spot = spotOf(state, court);
  return {
    you: seat,
    tick: state.tick,
    ball: court.ball,
    ring: {
      active: court.respawn === 0,
      x: ringX(spot.x, court.age, court.baskets),
      y: spot.y,
      baseX: spot.x,
      age: court.age,
      swaying: court.baskets >= SWAY_FROM,
    },
    baskets: scoreOf(state),
    winner: state.winner,
  };
};
