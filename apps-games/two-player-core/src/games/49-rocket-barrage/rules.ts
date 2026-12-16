import type { Rng } from "@web-games/kit";
import { otherSeat, type PerSeat, SEATS, type Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import {
  CANCEL_DISTANCE,
  COIN_DELAY,
  COIN_DISTANCE,
  COIN_X_RANGE,
  COIN_Y,
  FIELD_WIDTH,
  FLASH_TICKS,
  GUARD_TICKS,
  HEADING_START,
  HIT_DISTANCE,
  RELOAD_TICKS,
  REPLAY_HITS,
  REPLAY_TARGET,
  TARGET_HITS,
} from "./constants";
import {
  advanceRocket,
  distance,
  headingAt,
  launchFrom,
  toSeat,
  wheelPoint,
  worldDirection,
} from "./flight";
import type { BarrageState, BarrageView, FireAction, Rocket, RocketView, WheelView } from "./types";

export const initBarrage = (firstSeat: Seat, rng: Rng): BarrageState => ({
  tick: 0,
  firstSeat,
  phase: { p1: rng.float(0, 2 * Math.PI), p2: rng.float(0, 2 * Math.PI) },
  readyAt: { p1: 0, p2: 0 },
  flashUntil: { p1: 0, p2: 0 },
  rockets: [],
  nextId: 1,
  hits: { p1: 0, p2: 0 },
  target: TARGET_HITS,
  coin: { x: FIELD_WIDTH / 2, y: COIN_Y },
  coinAt: 0,
  winner: null,
});

export const reloadLeft = (state: BarrageState, seat: Seat): number =>
  Math.max(0, state.readyAt[seat] - state.tick);

/** The heading of a seat's rocket now, in degrees in its own frame. */
export const headingOf = (state: BarrageState, seat: Seat): number =>
  headingAt(HEADING_START[seat], state.tick);

export const isLegalFire = (state: BarrageState, seat: Seat, action: FireAction): boolean =>
  state.winner === null &&
  SEATS.includes(seat) &&
  action !== null &&
  typeof action === "object" &&
  action.type === "fire" &&
  reloadLeft(state, seat) === 0;

export const applyFire = (state: BarrageState, seat: Seat): BarrageState => {
  const wheel = wheelPoint(seat, state.phase[seat], state.tick);
  const rocket = launchFrom(
    state.nextId,
    seat,
    wheel,
    worldDirection(seat, headingOf(state, seat)),
  );
  return {
    ...state,
    rockets: [...state.rockets, rocket],
    nextId: state.nextId + 1,
    readyAt: { ...state.readyAt, [seat]: state.tick + RELOAD_TICKS },
  };
};

/** Opposite rockets that meet destroy each other. */
const cancelled = (rockets: readonly Rocket[]): Set<number> => {
  const gone = new Set<number>();
  for (const a of rockets) {
    for (const b of rockets) {
      if (a.seat !== b.seat && a.id < b.id && distance(a, b) <= CANCEL_DISTANCE) {
        gone.add(a.id);
        gone.add(b.id);
      }
    }
  }
  return gone;
};

/** The step's hits, rockets that struck a wheel and the coin taker, if any. */
const strikes = (
  state: BarrageState,
  rockets: readonly Rocket[],
): { hit: Rocket[]; coinBy: Rocket | null } => {
  const hit: Rocket[] = [];
  let coinBy: Rocket | null = null;
  for (const rocket of rockets) {
    const rival = otherSeat(rocket.seat);
    if (distance(rocket, wheelPoint(rival, state.phase[rival], state.tick)) <= HIT_DISTANCE) {
      hit.push(rocket);
    } else if (coinBy === null && state.coin && distance(rocket, state.coin) <= COIN_DISTANCE) {
      coinBy = rocket;
    }
  }
  return { hit, coinBy };
};

/** The round result from the hit counts: a seat on the target wins; both on it replays from 8-8. */
const judge = (state: BarrageState): BarrageState => {
  const p1 = state.hits.p1 >= state.target;
  const p2 = state.hits.p2 >= state.target;
  if (p1 && p2) {
    return { ...state, hits: { p1: REPLAY_HITS, p2: REPLAY_HITS }, target: REPLAY_TARGET };
  }
  if (p1 || p2) return { ...state, winner: p1 ? "p1" : "p2" };
  if (state.tick < GUARD_TICKS) return state;
  const { p1: a, p2: b } = state.hits;
  return { ...state, winner: a === b ? "draw" : a > b ? "p1" : "p2" };
};

/** One fixed step: wheels and headings follow the clock, rockets fly, hit, cancel, take the coin. */
export const stepBarrage = (state: BarrageState, rng: Rng): BarrageState => {
  if (state.winner !== null) return state;
  const tick = state.tick + 1;
  const moved = { ...state, tick };
  const flown = state.rockets.flatMap((rocket) => {
    const next = advanceRocket(rocket);
    return next ? [next] : [];
  });
  const gone = cancelled(flown);
  const alive = flown.filter((rocket) => !gone.has(rocket.id));
  const { hit, coinBy } = strikes(moved, alive);
  const hits: Record<Seat, number> = { ...state.hits };
  const flashUntil: Record<Seat, number> = { ...state.flashUntil };
  for (const rocket of hit) {
    hits[rocket.seat] += 1;
    flashUntil[otherSeat(rocket.seat)] = tick + FLASH_TICKS;
  }
  let coin = state.coin;
  let coinAt = state.coinAt;
  if (coinBy) {
    hits[coinBy.seat] += 1;
    coin = null;
    coinAt = tick + COIN_DELAY;
  } else if (coin === null && tick >= coinAt) {
    coin = { x: rng.float(COIN_X_RANGE.min, COIN_X_RANGE.max), y: COIN_Y };
  }
  const struck = new Set(hit.map((rocket) => rocket.id));
  return judge({
    ...moved,
    rockets: alive.filter((rocket) => !struck.has(rocket.id)),
    hits,
    flashUntil,
    coin,
    coinAt,
  });
};

export const outcomeBarrage = (state: BarrageState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const scoreBarrage = (state: BarrageState): PerSeat<number> => state.hits;

const wheelView = (state: BarrageState, seat: Seat, viewer: Seat): WheelView => {
  const world = wheelPoint(seat, state.phase[seat], state.tick);
  const point = viewer === "p1" ? world : toSeat(viewer, world);
  return {
    x: point.x,
    y: point.y,
    heading: headingOf(state, seat),
    // the half turn of the other seat's frame is half a turn along the sine
    phase: viewer === "p1" ? state.phase[seat] : state.phase[seat] + Math.PI,
    headingStart: HEADING_START[seat],
    readyIn: reloadLeft(state, seat),
    flashLeft: Math.max(0, state.flashUntil[seat] - state.tick),
  };
};

const rocketView = (rocket: Rocket, viewer: Seat): RocketView => {
  const turn = viewer === "p1" ? 1 : -1;
  const point = toSeat(viewer, rocket);
  return {
    x: point.x,
    y: point.y,
    vx: rocket.vx * turn,
    vy: rocket.vy * turn,
    mine: rocket.seat === viewer,
    bounced: rocket.bounced,
  };
};

/** Everything is public. Each seat sees the field turned so its own wheel is at the bottom. */
export const viewBarrage = (state: BarrageState, seat: Seat): BarrageView => ({
  you: seat,
  tick: state.tick,
  me: wheelView(state, seat, seat),
  rival: wheelView(state, otherSeat(seat), seat),
  rockets: state.rockets.map((rocket) => rocketView(rocket, seat)),
  coin: state.coin ? toSeat(seat, state.coin) : null,
  coinIn: state.coin ? 0 : Math.max(0, state.coinAt - state.tick),
  hits: state.hits,
  target: state.target,
  winner: state.winner,
});
