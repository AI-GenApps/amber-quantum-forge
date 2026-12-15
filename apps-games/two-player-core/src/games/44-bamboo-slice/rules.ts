import { otherSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import { CANE_COUNT } from "./constants";
import { headingOf, isThrowingSwipe, throwAgainst } from "./flight";
import type { BambooAction, BambooState, CaneRow, Throw } from "./types";

export const fullRow = (): CaneRow => Array.from({ length: CANE_COUNT }, () => true);

export const standing = (row: CaneRow): number => row.filter(Boolean).length;

/** The rival's row as the thrower sees it: the rival's own frame mirrored left to right. */
export const targetsOf = (state: Pick<BambooState, "canes">, seat: Seat): CaneRow =>
  [...state.canes[otherSeat(seat)]].reverse();

/** A seat's row index for the cane at index `i` of the opposite seat's frame. */
export const mirrorIndex = (i: number): number => CANE_COUNT - 1 - i;

export const initialState = ({ firstSeat }: InitContext): BambooState => ({
  tick: 0,
  turn: firstSeat,
  stage: "aim",
  stageTick: 0,
  canes: { p1: fullRow(), p2: fullRow() },
  throws: { p1: 0, p2: 0 },
  lastLost: { p1: null, p2: null },
  replays: 0,
  flight: null,
  last: null,
  lastBy: { p1: null, p2: null },
  winner: null,
  draw: false,
});

export const isLegal = (state: BambooState, seat: Seat, action: BambooAction): boolean =>
  action?.type === "swipe" &&
  state.stage === "aim" &&
  seat === state.turn &&
  isThrowingSwipe(action);

/** The throw a swipe makes against the rival's row as it stands. */
export const throwOf = (state: BambooState, seat: Seat, action: BambooAction): Throw =>
  throwAgainst(targetsOf(state, seat), headingOf(action.dx, action.dy), action.curve);

/** A legal swipe sends the star on its way; the cut itself lands when the flight ends. */
export const apply = (state: BambooState, seat: Seat, action: BambooAction): BambooState => {
  if (!isLegal(state, seat, action)) throw new Error("bamboo slice: that swipe is not a throw now");
  return {
    ...state,
    stage: "flight",
    stageTick: state.tick,
    flight: { ...throwOf(state, seat, action), seat },
  };
};

export const outcome = (state: BambooState): RoundOutcome | null => {
  if (state.winner !== null) return { winner: state.winner };
  return state.draw ? { winner: "draw" } : null;
};
