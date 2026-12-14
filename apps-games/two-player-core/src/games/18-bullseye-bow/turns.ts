import { otherSeat, type Seat } from "../../match/seats";
import { ARROWS_EACH, ARROWS_PER_END, REGULATION_SHOTS } from "./constants";

/** Shots in one end: both seats shoot `ARROWS_PER_END` arrows. */
const SHOTS_PER_END = ARROWS_PER_END * 2;

export const isSudden = (shot: number): boolean => shot >= REGULATION_SHOTS;

/** End 1 to 3 for a regulation shot, 0 in sudden death. */
export const endOf = (shot: number): number =>
  isSudden(shot) ? 0 : Math.floor(shot / SHOTS_PER_END) + 1;

/**
 * Who shoots shot `shot`. Seat 1 (the first seat of the round) opens end 1, the other seat opens
 * end 2, and so on; within an end the seats alternate. Sudden death rounds alternate the same way
 * every time, first seat first.
 */
export const shooterOf = (shot: number, firstSeat: Seat): Seat => {
  if (isSudden(shot)) return (shot - REGULATION_SHOTS) % 2 === 0 ? firstSeat : otherSeat(firstSeat);
  const opener = Math.floor(shot / SHOTS_PER_END) % 2 === 0 ? firstSeat : otherSeat(firstSeat);
  return shot % 2 === 0 ? opener : otherSeat(opener);
};

/** Index into `winds`: both seats shoot their k-th arrow in the same wind. */
export const windIndexOf = (shot: number): number =>
  isSudden(shot)
    ? ARROWS_EACH + Math.floor((shot - REGULATION_SHOTS) / 2)
    : Math.floor(shot / SHOTS_PER_END) * ARROWS_PER_END + Math.floor((shot % SHOTS_PER_END) / 2);

/** True for the last arrow of an end, which gets the longer tally beat. */
export const endsEnd = (shot: number): boolean =>
  !isSudden(shot) && shot % SHOTS_PER_END === SHOTS_PER_END - 1;
