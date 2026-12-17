import type { Seat } from "@web-games/two-player-core";

/** Seat 1 is Red, seat 2 is Blue, everywhere the player reads a name. */
export const seatName = (seat: Seat): string => (seat === "p1" ? "Red" : "Blue");
