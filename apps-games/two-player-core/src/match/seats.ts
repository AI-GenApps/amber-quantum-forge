/** Seat 1 sits at the bottom of the screen, seat 2 at the top, rotated 180 degrees. */
export const SEATS = ["p1", "p2"] as const;
export type Seat = (typeof SEATS)[number];

export const otherSeat = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

/** Two people on one device, or one person (seat 1) against a bot (seat 2). */
export type MatchMode = "friend" | "bot";

/** In a bot match the bot always plays seat 2, the top seat. */
export const BOT_SEAT: Seat = "p2";

export const MATCH_PHASES = ["setup", "countdown", "playing", "round-end", "match-end"] as const;
export type MatchPhase = (typeof MATCH_PHASES)[number];

/** A value for each seat. */
export type PerSeat<T> = Readonly<Record<Seat, T>>;
