import type { Seat } from "../../match/seats";
import { COURT_L, COURT_W } from "./constants";

/** Seat 2 sits across the court: its own frame is the world turned half a turn. */
export const toFrame = (seat: Seat, x: number, y: number): { x: number; y: number } =>
  seat === "p1" ? { x, y } : { x: COURT_W - x, y: COURT_L - y };

/** The half turn is its own inverse, so one mapping serves both directions. */
export const fromFrame = (...args: Parameters<typeof toFrame>): ReturnType<typeof toFrame> =>
  toFrame(...args);
