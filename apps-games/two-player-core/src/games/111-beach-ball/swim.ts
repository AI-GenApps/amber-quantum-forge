import type { Seat } from "../../match/seats";
import {
  DASH_COOLDOWN_TICKS,
  DASH_MULTIPLIER,
  DASH_TICKS,
  HALF,
  MIDLINE_GAP,
  POOL_H,
  POOL_W,
  SWIMMER_ACCEL,
  SWIMMER_R,
  SWIMMER_SPEED,
} from "./constants";
import type { Mover, Swimmer, Vec } from "./types";

const towards = (value: number, target: number, step: number): number =>
  Math.abs(target - value) <= step ? target : value + Math.sign(target - value) * step;

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/** Where a seat's swimmer centre may be: inside the walls, the end line and its own half. */
export const bounds = (seat: Seat): { xMin: number; xMax: number; yMin: number; yMax: number } =>
  seat === "p1"
    ? {
        xMin: SWIMMER_R,
        xMax: POOL_W - SWIMMER_R,
        yMin: HALF + MIDLINE_GAP,
        yMax: POOL_H - SWIMMER_R,
      }
    : { xMin: SWIMMER_R, xMax: POOL_W - SWIMMER_R, yMin: SWIMMER_R, yMax: HALF - MIDLINE_GAP };

/** The heading a dash follows: the swimmer's motion, or straight at the rival's end line when still. */
export const dashHeading = (seat: Seat, swimmer: Mover): Vec => {
  const speed = Math.hypot(swimmer.vx, swimmer.vy);
  if (speed > 3) return { x: swimmer.vx / speed, y: swimmer.vy / speed };
  return { x: 0, y: seat === "p1" ? -1 : 1 };
};

export const startDash = (seat: Seat, swimmer: Swimmer): Swimmer => {
  const heading = dashHeading(seat, swimmer);
  const speed = SWIMMER_SPEED * DASH_MULTIPLIER;
  return {
    ...swimmer,
    vx: heading.x * speed,
    vy: heading.y * speed,
    dashLeft: DASH_TICKS,
    dashHeading: heading,
    cooldown: DASH_TICKS + DASH_COOLDOWN_TICKS,
  };
};

/** The velocity a swimmer reaches this step: the dash burst, or an acceleration toward the stick. */
export const steerVelocity = (swimmer: Swimmer): Mover => {
  if (swimmer.dashLeft > 0) {
    const speed = SWIMMER_SPEED * DASH_MULTIPLIER;
    return { ...swimmer, vx: swimmer.dashHeading.x * speed, vy: swimmer.dashHeading.y * speed };
  }
  const step = SWIMMER_ACCEL / 60;
  return {
    ...swimmer,
    vx: towards(swimmer.vx, swimmer.stick.x * SWIMMER_SPEED, step),
    vy: towards(swimmer.vy, swimmer.stick.y * SWIMMER_SPEED, step),
  };
};

/** Pulls a swimmer back inside its bounds and drops the speed that pushes against them. */
export const keepInside = (seat: Seat, m: Mover): Mover => {
  const { xMin, xMax, yMin, yMax } = bounds(seat);
  const x = clamp(m.x, xMin, xMax);
  const y = clamp(m.y, yMin, yMax);
  return {
    x,
    y,
    vx: x !== m.x && Math.sign(m.vx) === Math.sign(m.x - x) ? 0 : m.vx,
    vy: y !== m.y && Math.sign(m.vy) === Math.sign(m.y - y) ? 0 : m.vy,
  };
};
