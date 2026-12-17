import type { PerSeat, Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import {
  ACCEL,
  BROKEN,
  CHAR_R,
  CRACK_TICKS,
  DT,
  FLOOR_H,
  FLOOR_W,
  GUARD_TICKS,
  MAX_SPEED,
  SHOVE_RESTITUTION,
  START_P1,
  START_P2,
  TILE_COUNT,
  WHOLE,
} from "./constants";
import { reachableTiles, tileIndexAt, turnTiles } from "./floor";
import type { IceAction, IceState, IceView, Skater, SkaterView } from "./types";

const skaterAt = (spot: { x: number; y: number }): Skater => ({
  x: spot.x,
  y: spot.y,
  vx: 0,
  vy: 0,
  tvx: 0,
  tvy: 0,
  fallen: false,
});

/** A whole floor and both characters on their start tiles. */
export const initIce = (_context: InitContext): IceState => ({
  tick: 0,
  tiles: Array.from({ length: TILE_COUNT }, () => WHOLE),
  skaters: { p1: skaterAt(START_P1), p2: skaterAt(START_P2) },
  winner: null,
});

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/** A steer needs two finite numbers (the core clamps them); a release needs nothing. */
export const isLegalAction = (state: IceState, seat: Seat, action: IceAction): boolean => {
  if (state.winner !== null) return false;
  if (seat !== "p1" && seat !== "p2") return false;
  if (typeof action !== "object" || action === null) return false;
  if (action.type === "release") return true;
  return action.type === "steer" && isFiniteNumber(action.x) && isFiniteNumber(action.y);
};

const clampUnit = (value: number): number => Math.min(1, Math.max(-1, value));

/** The stick as a unit-or-shorter vector (x right, y up on the seat's own screen). */
export const stickVector = (x: number, y: number): { x: number; y: number } => {
  const cx = clampUnit(x);
  const cy = clampUnit(y);
  const length = Math.hypot(cx, cy);
  return length > 1 ? { x: cx / length, y: cy / length } : { x: cx, y: cy };
};

export const applyAction = (state: IceState, seat: Seat, action: IceAction): IceState => {
  const stick = action.type === "release" ? { x: 0, y: 0 } : stickVector(action.x, action.y);
  // Own frame to world: seat 1 looks up the floor (world y falls), seat 2 down it, mirrored left to right.
  const sign = seat === "p1" ? 1 : -1;
  const skater = {
    ...state.skaters[seat],
    tvx: sign * stick.x * MAX_SPEED + 0,
    tvy: -sign * stick.y * MAX_SPEED + 0,
  };
  return { ...state, skaters: { ...state.skaters, [seat]: skater } };
};

const clampTo = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

const moveSkater = (skater: Skater): Skater => {
  const dvx = skater.tvx - skater.vx;
  const dvy = skater.tvy - skater.vy;
  const gap = Math.hypot(dvx, dvy);
  const most = ACCEL * DT;
  const scale = gap > most ? most / gap : 1;
  const vx = skater.vx + dvx * scale;
  const vy = skater.vy + dvy * scale;
  return {
    ...skater,
    vx,
    vy,
    x: clampTo(skater.x + vx * DT, CHAR_R, FLOOR_W - CHAR_R),
    y: clampTo(skater.y + vy * DT, CHAR_R, FLOOR_H - CHAR_R),
  };
};

/** Two touching characters push each other apart and bounce (restitution 0.6, equal weight). */
const shove = (skaters: PerSeat<Skater>): PerSeat<Skater> => {
  const { p1, p2 } = skaters;
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const dist = Math.hypot(dx, dy);
  const touch = 2 * CHAR_R;
  if (dist >= touch) return skaters;
  const nx = dist === 0 ? 0 : dx / dist;
  const ny = dist === 0 ? 1 : dy / dist;
  const push = (touch - dist) / 2;
  const closing = (p1.vx - p2.vx) * nx + (p1.vy - p2.vy) * ny;
  const j = closing > 0 ? ((1 + SHOVE_RESTITUTION) * closing) / 2 : 0;
  return {
    p1: {
      ...p1,
      x: clampTo(p1.x - nx * push, CHAR_R, FLOOR_W - CHAR_R),
      y: clampTo(p1.y - ny * push, CHAR_R, FLOOR_H - CHAR_R),
      vx: p1.vx - j * nx,
      vy: p1.vy - j * ny,
    },
    p2: {
      ...p2,
      x: clampTo(p2.x + nx * push, CHAR_R, FLOOR_W - CHAR_R),
      y: clampTo(p2.y + ny * push, CHAR_R, FLOOR_H - CHAR_R),
      vx: p2.vx + j * nx,
      vy: p2.vy + j * ny,
    },
  };
};

/** Cracks run down and break; a whole tile under a character starts to crack. */
const ageTiles = (tiles: readonly number[], skaters: PerSeat<Skater>): number[] => {
  const next = tiles.map((tile) => (tile > 0 ? tile - 1 : tile));
  for (const seat of ["p1", "p2"] as const) {
    const index = tileIndexAt(skaters[seat].x, skaters[seat].y);
    if (index >= 0 && next[index] === WHOLE) next[index] = CRACK_TICKS;
  }
  return next;
};

const standsOnBroken = (tiles: readonly number[], skater: Skater): boolean =>
  tiles[tileIndexAt(skater.x, skater.y)] === BROKEN;

/** One fixed step: the characters slide, the tiles age, whoever stands on a broken tile falls. */
export const stepIce = (state: IceState): IceState => {
  if (state.winner !== null) return state;
  const tick = state.tick + 1;
  const skaters = shove({ p1: moveSkater(state.skaters.p1), p2: moveSkater(state.skaters.p2) });
  const tiles = ageTiles(state.tiles, skaters);
  const fallen = {
    p1: standsOnBroken(tiles, skaters.p1),
    p2: standsOnBroken(tiles, skaters.p2),
  };
  const marked = {
    p1: { ...skaters.p1, fallen: fallen.p1 },
    p2: { ...skaters.p2, fallen: fallen.p2 },
  };
  let winner: Seat | "draw" | null = null;
  if (fallen.p1 && fallen.p2) winner = "draw";
  else if (fallen.p1 || fallen.p2) winner = fallen.p1 ? "p2" : "p1";
  else if (tick >= GUARD_TICKS) winner = "draw";
  return { tick, tiles, skaters: marked, winner };
};

export const outcomeOf = (state: IceState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

const regionOf = (state: IceState, seat: Seat): number =>
  state.skaters[seat].fallen
    ? 0
    : reachableTiles(state.tiles, tileIndexAt(state.skaters[seat].x, state.skaters[seat].y));

/** Tiles each seat can still walk to. */
export const scoreOf = (state: IceState): PerSeat<number> => ({
  p1: regionOf(state, "p1"),
  p2: regionOf(state, "p2"),
});

const skaterView = (skater: Skater, turn: boolean): SkaterView => {
  const flip = turn ? -1 : 1;
  return {
    x: turn ? FLOOR_W - skater.x : skater.x,
    y: turn ? FLOOR_H - skater.y : skater.y,
    vx: skater.vx * flip,
    vy: skater.vy * flip,
    fallen: skater.fallen,
  };
};

export const viewOf = (state: IceState, seat: Seat): IceView => {
  const turn = seat === "p2";
  return {
    you: seat,
    tick: state.tick,
    over: state.winner !== null,
    skaters: {
      p1: skaterView(state.skaters.p1, turn),
      p2: skaterView(state.skaters.p2, turn),
    },
    tiles: turn ? turnTiles(state.tiles) : state.tiles,
    reach: scoreOf(state),
  };
};
