import { otherSeat, type Seat } from "../../match/seats";
import { AIM_TICKS, FLIGHT_TICKS, MAX_REPLAYS, RETURN_TICKS, THROW_CAP } from "./constants";
import { flightPath } from "./flight";
import { mirrorIndex, standing } from "./rules";
import type { BambooState, CaneRow, Throw, ThrowRecord } from "./types";

const LOST: Throw = { heading: 0, spin: 0, crossX: 0, out: false, cut: [] };

const record = (seat: Seat, thrown: Throw, lost: boolean): ThrowRecord => ({
  ...thrown,
  seat,
  lost,
  path: lost ? [] : flightPath(thrown.heading, thrown.spin),
});

/** Closes a throw: removes the cut canes from the rival's row and starts the return beat. */
const land = (state: BambooState, seat: Seat, thrown: Throw, lost: boolean): BambooState => {
  const rival = otherSeat(seat);
  const gone = new Set(thrown.cut.map(mirrorIndex));
  const row: CaneRow = state.canes[rival].map((up, i) => up && !gone.has(i));
  const first = thrown.cut[0];
  const entry = record(seat, thrown, lost);
  return {
    ...state,
    stage: "return",
    stageTick: state.tick,
    flight: null,
    canes: { ...state.canes, [rival]: row },
    throws: { ...state.throws, [seat]: state.throws[seat] + 1 },
    lastLost:
      first === undefined ? state.lastLost : { ...state.lastLost, [rival]: mirrorIndex(first) },
    last: entry,
    lastBy: { ...state.lastBy, [seat]: entry },
  };
};

const decide = (a: number, b: number): Seat | "draw" => (a === b ? "draw" : a > b ? "p1" : "p2");

const finish = (state: BambooState, verdict: Seat | "draw"): BambooState =>
  verdict === "draw"
    ? { ...state, stage: "over", draw: true }
    : { ...state, stage: "over", winner: verdict };

/** Both rows cleared on the same pair: each seat gets its last lost cane back for a replay. */
const replay = (state: BambooState): BambooState => {
  const only = (seat: Seat): CaneRow => state.canes[seat].map((_, i) => i === state.lastLost[seat]);
  return {
    ...state,
    replays: state.replays + 1,
    canes: { p1: only("p1"), p2: only("p2") },
  };
};

/** After a pair of throws: a clear wins, a double clear replays, the cap counts the canes left. */
const judge = (state: BambooState): BambooState | null => {
  const wins1 = standing(state.canes.p2) === 0;
  const wins2 = standing(state.canes.p1) === 0;
  if (wins1 && wins2) return state.replays >= MAX_REPLAYS ? finish(state, "draw") : replay(state);
  if (wins1 || wins2) return finish(state, wins1 ? "p1" : "p2");
  const byCanes = (): BambooState =>
    finish(state, decide(standing(state.canes.p1), standing(state.canes.p2)));
  if (state.replays > 0) {
    return state.replays >= MAX_REPLAYS ? byCanes() : { ...state, replays: state.replays + 1 };
  }
  return state.throws.p1 >= THROW_CAP ? byCanes() : null;
};

/** The return beat is over: judge a complete pair of throws, then pass the turn. */
const settle = (state: BambooState): BambooState => {
  const judged = state.throws.p1 === state.throws.p2 ? judge(state) : null;
  const base = judged ?? state;
  if (base.stage === "over") return base;
  return {
    ...base,
    stage: "aim",
    stageTick: state.tick,
    turn: otherSeat(state.turn),
    flight: null,
  };
};

/** One fixed step: the 8 s run down, the star flies, the return beat counts out. */
export const step = (state: BambooState): BambooState => {
  if (state.stage === "over") return state;
  const next = { ...state, tick: state.tick + 1 };
  const age = next.tick - next.stageTick;
  if (next.stage === "aim") return age >= AIM_TICKS ? land(next, next.turn, LOST, true) : next;
  if (next.stage === "flight") {
    const flight = next.flight;
    return age >= FLIGHT_TICKS && flight !== null ? land(next, flight.seat, flight, false) : next;
  }
  return age >= RETURN_TICKS ? settle(next) : next;
};
