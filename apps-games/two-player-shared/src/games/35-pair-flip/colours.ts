import type { Seat } from "@web-games/two-player-core";
import { PALETTE } from "../../theme";

/** Seat 1 is coral and seat 2 blue, the same as the score badges in the centre strip. */
export const SEAT_COLOUR: Readonly<Record<Seat, string>> = {
  p1: PALETTE.coral,
  p2: "#4F9DFF",
};
