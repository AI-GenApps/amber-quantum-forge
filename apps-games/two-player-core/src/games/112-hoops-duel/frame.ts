import type { Seat } from "../../match/seats";
import { COURT_L, COURT_W } from "./constants";

/** Seat 2 sits across the court: its own frame is the court turned half a turn. */
export const toFrame = (seat: Seat, x: number, y: number): { x: number; y: number } =>
  seat === "p1" ? { x, y } : { x: COURT_W - x, y: COURT_L - y };

/** A vector (no origin) in the seat's frame; the half turn is its own inverse. */
export const turnVector = (seat: Seat, x: number, y: number): { x: number; y: number } =>
  seat === "p1" ? { x, y } : { x: 0 - x, y: 0 - y };

/** A stick (x right, y toward the far hoop) as a court vector, its length kept to 1. */
export const stickToCourt = (seat: Seat, x: number, y: number): { x: number; y: number } => {
  const length = Math.hypot(x, y);
  const scale = length > 1 ? 1 / length : 1;
  const cx = x * scale;
  const cy = y * scale;
  return seat === "p1" ? { x: cx, y: 0 - cy } : { x: 0 - cx, y: cy };
};
