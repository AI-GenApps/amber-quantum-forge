import type { Seat } from "../../match/seats";
import { RING_DEGREES_PER_STEP, SLOT_DEGREES } from "./config";
import type { Dish } from "./types";

/** World angle of a dish in degrees, 0 to 360. */
export const dishAngle = (dish: Dish, rotation: number): number =>
  (((dish.slot * SLOT_DEGREES + rotation) % 360) + 360) % 360;

/** The bottom half (angles 0 to 180) is seat 1's, the top half seat 2's. */
export const halfOf = (angle: number): Seat => (angle < 180 ? "p1" : "p2");

/** Steps until a dish at `angle` turns out of its half. */
export const stepsInHalf = (angle: number): number => {
  const edge = angle < 180 ? 180 : 360;
  return Math.max(0, Math.floor((edge - angle) / RING_DEGREES_PER_STEP));
};
