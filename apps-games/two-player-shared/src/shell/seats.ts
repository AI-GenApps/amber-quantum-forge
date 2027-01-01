import type { MatchMode, PerSeat, Seat } from "@web-games/two-player-core";
import { fill } from "../i18n";
import { seatText } from "./messages/seats";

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
    : sideColor(seat));

const sideColor = (seat: Seat): string => (seat === "p1" ? seatText.red : seatText.blue);

export const boardViewer = (seat: Seat, online?: boolean): string =>
  online ? seatText.youInside : sideColor(seat);

export const otherSeat = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

/** How a seat or result is named: Red and Blue between friends, "You" and "Bot" against the bot. */
export const sideName = (mode: MatchMode, seat: Seat): string =>
  mode === "bot" ? (seat === "p1" ? seatText.you : seatText.bot) : seatName(seat);

/** `sideName` as the subject of a verb: Spanish cannot say "Tú falló". */
export const subjectName = (mode: MatchMode, seat: Seat): string => {
  const name = sideName(mode, seat);
  return name === seatText.you ? seatText.youSubject : name;
};

/** The side across from `seat`: "Blue" for Red between friends, "Bot" for the player against it. */
export const opponentName = (mode: MatchMode, seat: Seat): string =>
  sideName(mode, otherSeat(seat));

/** English only: "Blue's" for "Blue's lane". Use a whole message with `{name}` instead. */
export const sidePossessive = (mode: MatchMode, seat: Seat): string => {
  const name = sideName(mode, seat);
  return name === "You" ? "Your" : `${name}'s`; // english: only for games not moved yet.
};

/** English only, a name and a verb. Use `sideText` with whole messages instead. */
export const sideSays = (mode: MatchMode, seat: Seat, you: string, other: string): string => {
  const name = sideName(mode, seat);
  return `${name} ${name === "You" ? you : other}`;
};

/** A sentence about a side: `you` when the player reads about themselves, else `other` with `{name}`. */
export const sideText = (mode: MatchMode, seat: Seat, you: string, other: string): string => {
  const name = sideName(mode, seat);
  // Only {name}: the caller fills any other values afterwards.
  return name === seatText.you ? you : other.replace("{name}", () => name);
};

/** "You win" or "Blue wins". */
export const winText = (mode: MatchMode, seat: Seat): string =>
  sideText(mode, seat, seatText.youWin, seatText.wins);

/** The turn line for the half that belongs to `viewer`: "Your turn", "Blue's turn", "Bot's turn". */
export const turnText = (mode: MatchMode, viewer: Seat, turn: Seat): string =>
  viewer === turn ? seatText.yourTurn : sideText(mode, turn, seatText.yourTurn, seatText.turnOf);
