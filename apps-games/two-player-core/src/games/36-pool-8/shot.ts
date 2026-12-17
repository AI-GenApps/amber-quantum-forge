import type { Seat } from "../../match/seats";
import { BLACK_ID, CUE_ID } from "./constants";
import { ownerOf } from "./frame";
import type { TableEvent } from "./table";
import type { Ball, FoulKind, ShotLog } from "./types";

/** Reads one step's events into the shot log. */
export const foldEvents = (shot: ShotLog, events: readonly TableEvent[]): ShotLog => {
  let { firstContact, cushion } = shot;
  const potted = [...shot.potted];
  for (const event of events) {
    if (event.kind === "contact") {
      if (firstContact === null && (event.a === CUE_ID || event.b === CUE_ID)) {
        firstContact = event.a === CUE_ID ? event.b : event.a;
      }
    } else if (event.kind === "cushion") {
      if (firstContact !== null) cushion = true;
    } else {
      potted.push(event.ball);
    }
  }
  return { ...shot, firstContact, cushion, potted };
};

/** The balls of a seat's group still on the table. */
export const ballsLeft = (balls: readonly Ball[], seat: Seat): number =>
  balls.filter((ball) => !ball.potted && ownerOf(ball.id) === seat).length;

/** Ids a shot by `seat` may touch first: its own balls, or the black once its group is cleared. */
export const legalFirstIds = (balls: readonly Ball[], seat: Seat): number[] => {
  const own = balls.filter((ball) => !ball.potted && ownerOf(ball.id) === seat);
  if (own.length > 0) return own.map((ball) => ball.id);
  return balls.some((ball) => ball.id === BLACK_ID && !ball.potted) ? [BLACK_ID] : [];
};

export interface Verdict {
  readonly foul: FoulKind | null;
  /** The shooter's own balls potted. */
  readonly own: readonly number[];
  /** Rival group balls potted (they stay down and count for the rival). */
  readonly rival: readonly number[];
  readonly cue: boolean;
  /** The black was potted: "win" when it was legal, "lose" when early or fouled, else null. */
  readonly black: "win" | "lose" | null;
  /** A legal shot that potted an own ball keeps the turn. */
  readonly keep: boolean;
}

/**
 * Judges a settled shot for the shooter `seat`. A foul is the cue ball potted, a first contact
 * that is not the shooter's own ball (or the black once its group is cleared), or no ball touching
 * a cushion or dropping after that contact.
 */
export const verdictOf = (shot: ShotLog, seat: Seat): Verdict => {
  const cue = shot.potted.includes(CUE_ID);
  const own = shot.potted.filter((id) => ownerOf(id) === seat);
  const rival = shot.potted.filter(
    (id) => id !== CUE_ID && id !== BLACK_ID && ownerOf(id) !== seat,
  );
  const first = shot.firstContact;
  const rightFirst =
    first !== null && (ownerOf(first) === seat || (first === BLACK_ID && shot.ownBefore === 0));
  const anyDrop = shot.potted.some((id) => id !== CUE_ID);
  let foul: FoulKind | null = null;
  if (cue) foul = "scratch";
  else if (!rightFirst) foul = "wrong-ball";
  else if (!shot.cushion && !anyDrop) foul = "no-cushion";
  const blackPotted = shot.potted.includes(BLACK_ID);
  const black = !blackPotted ? null : foul === null && shot.ownBefore === 0 ? "win" : "lose";
  return { foul, own, rival, cue, black, keep: foul === null && own.length > 0 };
};
