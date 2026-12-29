import type { MatchMode, PerSeat, Seat } from "@web-games/two-player-core";

let online: PerSeat<string> | undefined;
export function showOnlineSeats(names: PerSeat<string>) {
  online = names;
  return () => {
    if (online === names) online = undefined;
  };
}

/** Seat 1 is Red, seat 2 is Blue, everywhere the player reads a name. */
export const seatName = (seat: Seat): string =>
  online?.[seat] ??
  (import.meta.env.MODE === "staging" && import.meta.env.VITE_DUO_THEMES === "true"
    ? seat === "p1"
      ? "P1"
      : "P2"
    : seat === "p1"
      ? "Red"
      : "Blue");

export const boardViewer = (seat: Seat, online?: boolean): string =>
  online ? "you" : seat === "p1" ? "Red" : "Blue";

export const otherSeat = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

/** How a seat or result is named: Red and Blue between friends, "You" and "Bot" against the bot. */
export const sideName = (mode: MatchMode, seat: Seat): string =>
  mode === "bot" ? (seat === "p1" ? "You" : "Bot") : seatName(seat);

/** The side across from `seat`: "Blue" for Red between friends, "Bot" for the player against it. */
export const opponentName = (mode: MatchMode, seat: Seat): string =>
  sideName(mode, otherSeat(seat));

/** "Red's", "Blue's", "Your" or "Bot's": for "Blue's lane" or "Your ship". */
export const sidePossessive = (mode: MatchMode, seat: Seat): string => {
  const name = sideName(mode, seat);
  return name === "You" ? "Your" : `${name}'s`;
};

/** A sentence about a side with the verb agreeing: `sideSays(mode, seat, "win", "wins")`. */
export const sideSays = (mode: MatchMode, seat: Seat, you: string, other: string): string => {
  const name = sideName(mode, seat);
  return `${name} ${name === "You" ? you : other}`;
};

/** The turn line for the half that belongs to `viewer`: "Your turn", "Blue's turn", "Bot's turn". */
export const turnText = (mode: MatchMode, viewer: Seat, turn: Seat): string =>
  viewer === turn ? "Your turn" : `${sidePossessive(mode, turn)} turn`;
