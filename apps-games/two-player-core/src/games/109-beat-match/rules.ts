import type { Rng } from "@web-games/kit";
import { type PerSeat, SEATS, type Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import { planChart, SCROLL_TICKS, songEnd } from "./chart";
import { addPoints, GOOD_TICKS, judgeTap, LOCK_TICKS, targetNote } from "./judge";
import type {
  BeatResult,
  BeatState,
  BeatView,
  Flash,
  Judgement,
  Lane,
  SeatState,
  TapAction,
  ViewNote,
} from "./types";

const freshSeat = (count: number): SeatState => ({
  points: 0,
  streak: 0,
  judged: Array.from({ length: count }, () => null),
  lockUntil: [0, 0],
  flash: [null, null],
});

export const initBeat = (rng: Rng): BeatState => {
  const chart = planChart(rng);
  return {
    tick: 0,
    chart,
    endTick: songEnd(chart),
    seats: { p1: freshSeat(chart.length), p2: freshSeat(chart.length) },
    result: null,
  };
};

const isLane = (lane: unknown): lane is Lane => lane === 0 || lane === 1;

/** A tap is legal while the song plays, from a seat, on a real pad that is not locked. */
export const isLegal = (state: BeatState, seat: Seat, action: TapAction): boolean =>
  state.result === null &&
  SEATS.includes(seat) &&
  action?.type === "tap" &&
  isLane(action.lane) &&
  state.tick >= state.seats[seat].lockUntil[action.lane];

const setFlash = (seatState: SeatState, lane: Lane, flash: Flash): SeatState["flash"] =>
  lane === 0 ? [flash, seatState.flash[1]] : [seatState.flash[0], flash];

/** Scores one judgement for a seat, with its streak and the flash on a pad. */
const award = (
  seat: SeatState,
  lane: Lane,
  judgement: Judgement,
  tick: number,
): Pick<SeatState, "points" | "streak" | "flash"> => ({
  points: addPoints(seat.points, judgement),
  streak: judgement === "perfect" ? seat.streak + 1 : 0,
  flash: setFlash(seat, lane, { judgement, tick }),
});

const withJudged = (
  judged: readonly (Judgement | null)[],
  id: number,
  judgement: Judgement,
): (Judgement | null)[] => judged.map((value, index) => (index === id ? judgement : value));

export const apply = (state: BeatState, seat: Seat, action: TapAction): BeatState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`109-beat-match: ${seat} cannot tap now`);
  }
  const mine = state.seats[seat];
  const { lane } = action;
  const note = targetNote(state.chart, mine.judged, lane, state.tick);
  let next: SeatState;
  if (note === null) {
    const lockUntil: [number, number] =
      lane === 0
        ? [state.tick + LOCK_TICKS, mine.lockUntil[1]]
        : [mine.lockUntil[0], state.tick + LOCK_TICKS];
    next = { ...mine, ...award(mine, lane, "wrong", state.tick), lockUntil };
  } else {
    const dt = state.tick - note.at;
    const judgement = mine.judged[note.id] === "miss" ? "late" : judgeTap(dt);
    next = {
      ...mine,
      ...award(mine, lane, judgement, state.tick),
      judged: withJudged(mine.judged, note.id, judgement),
    };
  }
  return { ...state, seats: { ...state.seats, [seat]: next } };
};

/** Notes nobody tapped by 140 ms after their time are misses. */
const expire = (seat: SeatState, state: BeatState, tick: number): SeatState => {
  let next = seat;
  for (const note of state.chart) {
    if (tick - note.at <= GOOD_TICKS) break;
    if (next.judged[note.id] !== null) continue;
    next = {
      ...next,
      ...award(next, note.lane, "miss", tick),
      judged: withJudged(next.judged, note.id, "miss"),
    };
  }
  return next;
};

const decide = (seats: PerSeat<SeatState>, tick: number, endTick: number): BeatResult | null => {
  if (tick < endTick) return null;
  if (seats.p1.points === seats.p2.points) return "draw";
  return seats.p1.points > seats.p2.points ? "p1" : "p2";
};

/** One fixed step: the song clock, the expiry of missed notes, and the verdict at the end. */
export const step = (state: BeatState): BeatState => {
  if (state.result !== null) return state;
  const tick = state.tick + 1;
  const seats = {
    p1: expire(state.seats.p1, state, tick),
    p2: expire(state.seats.p2, state, tick),
  };
  return { ...state, tick, seats, result: decide(seats, tick, state.endTick) };
};

export const outcome = (state: BeatState): RoundOutcome | null =>
  state.result === null ? null : { winner: state.result };

export const score = (state: BeatState): PerSeat<number> => ({
  p1: state.seats.p1.points,
  p2: state.seats.p2.points,
});

const approaching = (state: BeatState, seat: SeatState): ViewNote[] =>
  state.chart
    .filter((note) => seat.judged[note.id] === null && note.at - state.tick <= SCROLL_TICKS)
    .map((note) => ({ id: note.id, lane: note.lane, at: note.at, eta: note.at - state.tick }));

export const view = (state: BeatState, seat: Seat): BeatView => {
  const mine = state.seats[seat];
  const lane = (index: Lane) => ({
    lockedFor: Math.max(0, mine.lockUntil[index] - state.tick),
    flash: mine.flash[index],
  });
  return {
    you: seat,
    tick: state.tick,
    endTick: state.endTick,
    notes: approaching(state, mine),
    lanes: [lane(0), lane(1)],
    streak: mine.streak,
    points: score(state),
    result: state.result,
  };
};
