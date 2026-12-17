import type { Rng } from "@web-games/kit";
import { type Body, contactBetween, type Shape } from "../../kits/physics";
import type { PerSeat, Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import {
  FISH_R,
  FORWARD_SPEED,
  GUARD_TICKS,
  LANE_W,
  LATERAL_PER_TICK,
  METRES_PER_UNIT,
  PASSED_AHEAD,
  ROW_HALF,
  START_GAP,
  STUN_SPEED,
  STUN_TICKS,
  VIEW_ROWS,
  WALL_ACCEL,
  WALL_START_SPEED,
} from "./constants";
import { generateRows } from "./rows";
import type { Fish, FishState, FishView, Row, RowView, SteerAction } from "./types";

const freshFish = (): Fish => ({
  x: LANE_W / 2,
  target: LANE_W / 2,
  stun: 0,
  gap: START_GAP,
  distance: 0,
  hits: 0,
  lastHit: -1,
  cursor: 0,
  caughtAt: null,
});

export const initFish = (rng: Rng): FishState => ({
  tick: 0,
  rows: generateRows(rng),
  fish: { p1: freshFish(), p2: freshFish() },
  result: null,
});

/** Speed of the wall of chasers in units per second, `tick` steps into the round. */
export const wallSpeedAt = (tick: number): number => WALL_START_SPEED + (WALL_ACCEL * tick) / 60;

const isSteer = (action: unknown): action is SteerAction => {
  if (typeof action !== "object" || action === null) return false;
  const { type, x, seat } = action as Partial<SteerAction>;
  return (
    type === "steer" &&
    typeof x === "number" &&
    Number.isFinite(x) &&
    (seat === undefined || seat === "p1" || seat === "p2")
  );
};

/** A steer is legal while the round runs, for the seat that sends it. */
export const isLegalSteer = (state: FishState, seat: Seat, action: SteerAction): boolean =>
  isSteer(action) &&
  state.result === null &&
  (action.seat === undefined || action.seat === seat) &&
  state.fish[seat].caughtAt === null;

export const applySteer = (state: FishState, seat: Seat, action: SteerAction): FishState => {
  if (!isLegalSteer(state, seat, action)) {
    throw new Error(`fish dash: ${seat} cannot steer to ${String((action as SteerAction)?.x)} now`);
  }
  const target = Math.min(LANE_W, Math.max(0, action.x));
  return { ...state, fish: { ...state.fish, [seat]: { ...state.fish[seat], target } } };
};

const asBody = (shape: Shape, x: number, y: number): Body => ({
  id: 0,
  label: "",
  type: "static",
  shape,
  x,
  y,
  vx: 0,
  vy: 0,
  invMass: 0,
  restitution: 0,
  friction: 0,
  damping: 0,
  sensor: false,
  group: 1,
  mask: 1,
});

/** True when a fish at lane x and distance `distance` overlaps a coral block of the row. */
export const touchesRow = (row: Row, x: number, distance: number): boolean => {
  const fish = asBody({ type: "circle", r: FISH_R }, x, distance);
  return row.blocks.some((block) => {
    const half = (block.x1 - block.x0) / 2;
    const coral = asBody({ type: "aabb", hw: half, hh: ROW_HALF }, block.x0 + half, row.y);
    return contactBetween(fish, coral) !== null;
  });
};

const towards = (from: number, to: number, step: number): number =>
  Math.abs(to - from) <= step ? to : from + Math.sign(to - from) * step;

const stepOne = (fish: Fish, rows: readonly Row[], tick: number): Fish => {
  if (fish.caughtAt !== null) return fish;
  const speed = fish.stun > 0 ? STUN_SPEED : FORWARD_SPEED;
  const x = Math.min(
    LANE_W - FISH_R,
    Math.max(FISH_R, towards(fish.x, fish.target, LATERAL_PER_TICK)),
  );
  const distance = fish.distance + speed / 60;
  const gap = fish.gap + (speed - wallSpeedAt(tick)) / 60;
  let cursor = fish.cursor;
  while (rows[cursor] !== undefined && (rows[cursor] as Row).y - distance < PASSED_AHEAD) {
    cursor += 1;
  }
  const next: Fish = {
    ...fish,
    x,
    distance,
    gap,
    cursor,
    stun: Math.max(0, fish.stun - 1),
    caughtAt: gap <= 0 ? tick + 1 : null,
  };
  const row = rows[cursor];
  if (row === undefined || row.id === fish.lastHit) return next;
  if (Math.abs(row.y - distance) >= ROW_HALF + FISH_R || !touchesRow(row, x, distance)) return next;
  return { ...next, stun: STUN_TICKS, hits: fish.hits + 1, lastHit: row.id };
};

const resultOf = (fish: PerSeat<Fish>, tick: number): FishState["result"] => {
  const out1 = fish.p1.caughtAt !== null;
  const out2 = fish.p2.caughtAt !== null;
  if (out1 && out2) return "draw";
  if (out1) return "p2";
  if (out2) return "p1";
  if (tick < GUARD_TICKS) return null;
  if (fish.p1.gap === fish.p2.gap) return "draw";
  return fish.p1.gap > fish.p2.gap ? "p1" : "p2";
};

/** One fixed step: the wall closes in, the fish swim, coral stuns, and a catch ends the round. */
export const stepFish = (state: FishState): FishState => {
  if (state.result !== null) return state;
  const fish = {
    p1: stepOne(state.fish.p1, state.rows, state.tick),
    p2: stepOne(state.fish.p2, state.rows, state.tick),
  };
  const tick = state.tick + 1;
  return { ...state, tick, fish, result: resultOf(fish, tick) };
};

export const outcomeOf = (state: FishState): RoundOutcome | null =>
  state.result === null ? null : { winner: state.result };

/** Metres swum by each seat. */
export const scoreOf = (state: FishState): PerSeat<number> => ({
  p1: state.fish.p1.distance * METRES_PER_UNIT,
  p2: state.fish.p2.distance * METRES_PER_UNIT,
});

const rowsAhead = (state: FishState, fish: Fish): RowView[] =>
  state.rows.slice(fish.cursor, fish.cursor + VIEW_ROWS).map((row) => ({
    id: row.id,
    ahead: row.y - fish.distance,
    blocks: row.blocks,
    free: row.free,
  }));

export const viewOf = (state: FishState, seat: Seat): FishView => {
  const fish = state.fish[seat];
  const rival = state.fish[seat === "p1" ? "p2" : "p1"];
  return {
    you: seat,
    tick: state.tick,
    x: fish.x,
    target: fish.target,
    stun: fish.stun,
    gap: fish.gap,
    distance: fish.distance,
    hits: fish.hits,
    alive: fish.caughtAt === null,
    wallSpeed: wallSpeedAt(state.tick),
    rows: rowsAhead(state, fish),
    rival: { distance: rival.distance, gap: rival.gap, alive: rival.caughtAt === null },
    result: state.result,
  };
};
