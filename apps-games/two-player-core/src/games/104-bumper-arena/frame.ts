import type { Seat } from "../../match/seats";
import { WORLD_HEIGHT, WORLD_WIDTH } from "./constants";

/** Seat 2 sees the world turned half a turn; the same call maps either way. */
export const toWorld = (seat: Seat, point: { x: number; y: number }): { x: number; y: number } =>
  seat === "p1" ? point : { x: WORLD_WIDTH - point.x, y: WORLD_HEIGHT - point.y };

export const fromWorld = (...args: Parameters<typeof toWorld>): ReturnType<typeof toWorld> =>
  toWorld(...args);

/** A direction or velocity: only the sign flips. */
export const vectorToWorld = (
  seat: Seat,
  vector: { x: number; y: number },
): { x: number; y: number } => (seat === "p1" ? vector : { x: -vector.x, y: -vector.y });

export const vectorFromWorld = (
  ...args: Parameters<typeof vectorToWorld>
): ReturnType<typeof vectorToWorld> => vectorToWorld(...args);
