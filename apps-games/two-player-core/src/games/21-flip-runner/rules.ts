import type { Rng } from "@web-games/kit";
import { type PerSeat, SEATS, type Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import type { FlipAction, FlipResult, FlipState, FlipView, Runner, ViewZone, Wall } from "./types";
import {
  FLIP_TICKS,
  hitsZone,
  POINTS_PER_METRE,
  planZones,
  RECOVER_TICKS,
  ROUND_CAP_TICKS,
  RUNNER_LEN,
  SIGHT,
  speedAtTick,
  TICKS_PER_SECOND,
  VIEW_ZONES,
} from "./zones";

/** Both runners start on the left wall, so the same zones mean the same luck. */
const START: Runner = {
  wall: 0,
  air: 0,
  cool: 0,
  alive: true,
  diedAt: null,
  diedDistance: null,
  flipAt: null,
};

export const initFlip = (rng: Rng): FlipState => ({
  tick: 0,
  distance: 0,
  zones: planZones(rng),
  runners: { p1: START, p2: START },
  result: null,
});

export const canFlip = (runner: Runner): boolean =>
  runner.alive && runner.air === 0 && runner.cool === 0;

/** A flip is legal while the round runs and the runner clings, is past its recovery and is alive. */
export const isLegal = (state: FlipState, seat: Seat, action: FlipAction): boolean =>
  state.result === null &&
  SEATS.includes(seat) &&
  action?.type === "flip" &&
  canFlip(state.runners[seat]);

export const apply = (state: FlipState, seat: Seat, action: FlipAction): FlipState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`21-flip-runner: ${seat} cannot flip now`);
  }
  const runner = state.runners[seat];
  const flipped: Runner = {
    ...runner,
    wall: (1 - runner.wall) as Wall,
    air: FLIP_TICKS,
    flipAt: state.tick,
  };
  return { ...state, runners: { ...state.runners, [seat]: flipped } };
};

/** One runner for one step: flight, landing, recovery, and a hit check while it clings. */
const run = (state: FlipState, runner: Runner, tick: number, distance: number): Runner => {
  if (!runner.alive) return runner;
  const landing = runner.air === 1;
  const air = Math.max(0, runner.air - 1);
  const cool = landing ? RECOVER_TICKS : runner.air > 0 ? 0 : Math.max(0, runner.cool - 1);
  const moved: Runner = { ...runner, air, cool };
  if (air === 0 && hitsZone(state.zones, runner.wall, distance)) {
    return { ...moved, alive: false, diedAt: tick, diedDistance: distance };
  }
  return moved;
};

/** One runner out: the other wins. Both out on the same step, or both running at the cap: a draw. */
const decide = (runners: PerSeat<Runner>, tick: number): FlipResult | null => {
  const [a, b] = [runners.p1.alive, runners.p2.alive];
  if (a && !b) return "p1";
  if (b && !a) return "p2";
  if (!a && !b) return "draw";
  return tick >= ROUND_CAP_TICKS ? "draw" : null;
};

/** One fixed step: the world scrolls, runners fly, land and may be hit. */
export const step = (state: FlipState): FlipState => {
  if (state.result !== null) return state;
  const tick = state.tick + 1;
  const distance = state.distance + speedAtTick(state.tick) / TICKS_PER_SECOND;
  const runners = {
    p1: run(state, state.runners.p1, tick, distance),
    p2: run(state, state.runners.p2, tick, distance),
  };
  return { ...state, tick, distance, runners, result: decide(runners, tick) };
};

export const outcome = (state: FlipState): RoundOutcome | null =>
  state.result === null ? null : { winner: state.result };

const travelled = (state: FlipState, seat: Seat): number =>
  state.runners[seat].diedDistance ?? state.distance;

/** Metres travelled by each seat. */
export const score = (state: FlipState): PerSeat<number> => ({
  p1: Math.floor(travelled(state, "p1") / POINTS_PER_METRE),
  p2: Math.floor(travelled(state, "p2") / POINTS_PER_METRE),
});

const ahead = (state: FlipState): ViewZone[] =>
  state.zones
    .map((zone) => ({ ...zone, ahead: zone.start - state.distance - RUNNER_LEN }))
    .filter((zone) => zone.end > state.distance && zone.ahead <= SIGHT)
    .slice(0, VIEW_ZONES);

export const view = (state: FlipState, seat: Seat): FlipView => {
  const runner = state.runners[seat];
  const rival = state.runners[seat === "p1" ? "p2" : "p1"];
  return {
    you: seat,
    tick: state.tick,
    wall: runner.wall,
    air: runner.air,
    cool: runner.cool,
    canFlip: state.result === null && canFlip(runner),
    alive: runner.alive,
    distance: travelled(state, seat),
    speed: speedAtTick(state.tick),
    zones: ahead(state),
    rival: {
      distance: rival.diedDistance ?? state.distance,
      alive: rival.alive,
    },
    result: state.result,
  };
};
