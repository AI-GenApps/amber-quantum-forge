/** Seat 1 sits at the bottom of the screen, seat 2 at the top, rotated 180 degrees. */
export const SEATS = ["p1", "p2"] as const;
export type Seat = (typeof SEATS)[number];

export const otherSeat = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

/** Two people on one device, or one person against a bot. */
export type MatchMode = "friend" | "bot";

export const MATCH_PHASES = ["setup", "countdown", "playing", "round-end", "match-end"] as const;
export type MatchPhase = (typeof MATCH_PHASES)[number];
