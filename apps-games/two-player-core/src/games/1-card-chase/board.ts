import type { PerSeat, Seat } from "../../match/seats";

/** Squares on the ring track, numbered 0 to 39 clockwise as the bottom seat sees them. */
export const RING = 40;
/** Pawns each seat has. */
export const PAWNS = 3;
/** Progress 0 is "in base"; 1 to 40 are the ring squares from the pawn's own entry. */
export const BASE = 0;
export const RING_END = 40;
/** Progress 41 to 44 is the pawn's own home lane (safe from bumps). */
export const LANE_START = 41;
export const LANE_END = 44;
/** Progress 45 is the castle; a pawn must land on it exactly, and any number can stand there. */
export const CASTLE = 45;

/** Red enters on square 0 (bottom edge), Blue on square 20 (top edge). */
export const ENTRY: PerSeat<number> = { p1: 0, p2: 20 };

export const isOnRing = (progress: number): boolean => progress >= 1 && progress <= RING_END;

/** The ring square a pawn at `progress` (1 to 40) stands on. */
export const squareOf = (seat: Seat, progress: number): number =>
  (ENTRY[seat] + progress - 1) % RING;

/** The progress a seat's pawn would have on ring `square`. */
export const progressAt = (seat: Seat, square: number): number =>
  ((((square - ENTRY[seat]) % RING) + RING) % RING) + 1;
