import { otherSeat, type PerSeat, SEATS, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome, StepContext } from "../../match/types";
import { lanePosition, startCab, stepCab, swipe } from "./cab";
import { CAB_LENGTH, CAR_LENGTH, FINISH, GUARD_TICKS, LANES, VIEW_ROWS } from "./constants";
import { makeTraffic } from "./traffic";
import type { CabAction, CabState, CabView, RowView } from "./types";

export const initRace = ({ rng }: InitContext): CabState => ({
  tick: 0,
  rows: makeTraffic(rng),
  cabs: { p1: startCab(), p2: startCab() },
  winner: null,
  events: { p1: [], p2: [] },
});

const DIRS = ["left", "right", "up"];

export const isLegal = (state: CabState, seat: Seat, action: CabAction): boolean =>
  state.winner === null &&
  SEATS.includes(seat) &&
  action !== null &&
  typeof action === "object" &&
  action.type === "swipe" &&
  action.seat === seat &&
  DIRS.includes(action.dir);

/** A swipe that has no effect (during a stumble, a jump, at the road's edge) is accepted and ignored. */
export const applyInput = (state: CabState, seat: Seat, action: CabAction): CabState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`65-cab-dash: ${seat} sent a swipe the rules refuse`);
  }
  return { ...state, cabs: { ...state.cabs, [seat]: swipe(state.cabs[seat], action.dir) } };
};

const raceWinner = (state: CabState, cabs: PerSeat<{ z: number }>): Seat | "draw" | null => {
  const done = SEATS.filter((seat) => cabs[seat].z >= FINISH);
  if (done.length === 2) return "draw";
  if (done.length === 1) return done[0] ?? null;
  if (state.tick + 1 < GUARD_TICKS) return null;
  if (cabs.p1.z === cabs.p2.z) return "draw";
  return cabs.p1.z > cabs.p2.z ? "p1" : "p2";
};

export const stepRace = (state: CabState, _context: StepContext): CabState => {
  const tick = state.tick + 1;
  if (state.winner !== null) return { ...state, tick, events: { p1: [], p2: [] } };
  const one = stepCab(state.cabs.p1, state.rows);
  const two = stepCab(state.cabs.p2, state.rows);
  const cabs = { p1: one.cab, p2: two.cab };
  return {
    ...state,
    tick,
    cabs,
    events: { p1: one.events, p2: two.events },
    winner: raceWinner(state, cabs),
  };
};

export const outcomeOf = (state: CabState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

/** The distance driven, in whole metres: the standing shown during the race. */
export const scoreOf = (state: CabState): PerSeat<number> => ({
  p1: Math.floor(state.cabs.p1.z),
  p2: Math.floor(state.cabs.p2.z),
});

/** The next rows on this seat's road that still hold a car and have not been passed. */
const rowsAhead = (state: CabState, seat: Seat): RowView[] => {
  const cab = state.cabs[seat];
  const ahead: RowView[] = [];
  state.rows.forEach((row, index) => {
    if (row.z + CAR_LENGTH <= cab.z - CAB_LENGTH) return;
    const lanes = row.lanes.filter((lane) => !cab.removed.includes(index * LANES + lane));
    if (lanes.length > 0) ahead.push({ dist: row.z - cab.z, lanes });
  });
  return ahead.slice(0, VIEW_ROWS);
};

/** Each seat sees its own road in its own frame; the rival's distance and speed are public. */
export const viewOf = (state: CabState, seat: Seat): CabView => {
  const cab = state.cabs[seat];
  const rival = state.cabs[otherSeat(seat)];
  return {
    you: seat,
    tick: state.tick,
    finish: FINISH,
    own: {
      distance: cab.z,
      speed: cab.speed,
      lane: cab.lane,
      lanePos: lanePosition(cab),
      queued: cab.queued,
      air: cab.air,
      rest: cab.rest,
      stumble: cab.stumble,
    },
    rows: rowsAhead(state, seat),
    rival: { distance: rival.z, speed: rival.speed },
    winner: state.winner,
    events: state.events[seat],
  };
};
