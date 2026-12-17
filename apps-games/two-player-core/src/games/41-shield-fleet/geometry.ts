import type { Seat } from "../../match/seats";
import { HULL_FRONT, SEA_H, SEA_W, SHIELD_GAP } from "./constants";

/** y of the front line of `seat`'s hull in the world frame (seat 1 at the bottom). */
export const hullY = (seat: Seat): number => (seat === "p1" ? SEA_H - HULL_FRONT : HULL_FRONT);

/** y of `seat`'s shield line in the world frame. */
export const shieldY = (seat: Seat): number =>
  seat === "p1" ? hullY(seat) - SHIELD_GAP : hullY(seat) + SHIELD_GAP;

/** Seat 2 sits across the sea: its frame is the world turned half a turn. */
export const flipX = (seat: Seat, x: number): number => (seat === "p1" ? x : SEA_W - x);
export const flipY = (seat: Seat, y: number): number => (seat === "p1" ? y : SEA_H - y);
