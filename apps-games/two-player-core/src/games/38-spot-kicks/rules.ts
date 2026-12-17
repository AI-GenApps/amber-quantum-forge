import { otherSeat, type PerSeat, SEATS, type Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import {
  COMMIT_TICKS,
  GOALS_TO_WIN,
  MAX_PAIRS,
  RESULT_TICKS,
  REVEAL_TICKS,
  ZONES,
} from "./constants";
import type { KickRecord, KickResult, SpotAction, SpotState, SpotView, Zone } from "./types";

/** The keeper sees the goal turned toward the kicker: left and right swap, centre stays. */
export const mirrorZone = (zone: Zone): Zone => (zone === "L" ? "R" : zone === "R" ? "L" : "C");

export const initSpot = (firstSeat: Seat): SpotState => ({
  tick: 0,
  firstSeat,
  phase: "commit",
  phaseTick: 0,
  n: 0,
  replay: false,
  kickLock: null,
  diveLock: null,
  history: [],
  goals: { p1: 0, p2: 0 },
  winner: null,
});

/** Seats alternate: the first seat kicks kick 0, the other kick 1, and so on. */
export const kickerOf = (state: SpotState): Seat =>
  state.n % 2 === 0 ? state.firstSeat : otherSeat(state.firstSeat);

export const roleOf = (state: SpotState, seat: Seat): "kicker" | "keeper" =>
  kickerOf(state) === seat ? "kicker" : "keeper";

const lockedBy = (state: SpotState, seat: Seat): boolean =>
  (roleOf(state, seat) === "kicker" ? state.kickLock : state.diveLock) !== null;

export const isLegalLock = (state: SpotState, seat: Seat, action: SpotAction): boolean =>
  state.winner === null &&
  state.phase === "commit" &&
  SEATS.includes(seat) &&
  action !== null &&
  typeof action === "object" &&
  ZONES.includes(action.zone) &&
  action.type === (roleOf(state, seat) === "kicker" ? "kick" : "dive") &&
  !lockedBy(state, seat);

/** Judges the open kick: the kicker's zone against the dive turned into the kicker's frame. */
export const judge = (kick: Zone | null, dive: Zone | null): KickResult => {
  if (kick === null) return "miss";
  if (dive === null) return "goal";
  return kick === mirrorZone(dive) ? "saved" : "goal";
};

/** Closes the commit span: the kick is played out and recorded. */
const reveal = (state: SpotState): SpotState => {
  const kicker = kickerOf(state);
  const result = judge(state.kickLock, state.diveLock);
  const record: KickRecord = {
    n: state.n,
    kicker,
    kick: state.kickLock,
    dive: state.diveLock,
    diveInKickerFrame: state.diveLock === null ? null : mirrorZone(state.diveLock),
    result,
  };
  return {
    ...state,
    phase: "reveal",
    phaseTick: 0,
    history: [...state.history, record],
    goals: result === "goal" ? { ...state.goals, [kicker]: state.goals[kicker] + 1 } : state.goals,
  };
};

export const applyLock = (state: SpotState, action: SpotAction): SpotState => {
  const next: SpotState =
    action.type === "kick"
      ? { ...state, kickLock: action.zone }
      : { ...state, diveLock: action.zone };
  return next.kickLock !== null && next.diveLock !== null ? reveal(next) : next;
};

/** The match is checked after each completed pair of kicks. */
const decide = (state: SpotState): SpotState["winner"] => {
  if (state.n % 2 === 0) return null;
  const { p1, p2 } = state.goals;
  const leader: Seat = p1 > p2 ? "p1" : "p2";
  if (Math.max(p1, p2) >= GOALS_TO_WIN && p1 !== p2) return leader;
  if ((state.n + 1) / 2 >= MAX_PAIRS) return p1 === p2 ? "draw" : leader;
  return null;
};

const nextKick = (state: SpotState): SpotState => {
  const winner = decide(state);
  if (winner !== null) return { ...state, winner };
  return {
    ...state,
    phase: "commit",
    phaseTick: 0,
    n: state.n + 1,
    replay: false,
    kickLock: null,
    diveLock: null,
  };
};

/** The 4 s span ran out: a lone lock counts, nobody locking replays once, then is a miss. */
const closeWindow = (state: SpotState): SpotState => {
  if (state.kickLock === null && state.diveLock === null && !state.replay) {
    return { ...state, replay: true, phaseTick: 0 };
  }
  return reveal(state);
};

export const stepSpot = (state: SpotState): SpotState => {
  if (state.winner !== null) return state;
  const next: SpotState = { ...state, tick: state.tick + 1, phaseTick: state.phaseTick + 1 };
  if (next.phase === "commit") return next.phaseTick >= COMMIT_TICKS ? closeWindow(next) : next;
  if (next.phase === "reveal") {
    return next.phaseTick >= REVEAL_TICKS ? { ...next, phase: "result", phaseTick: 0 } : next;
  }
  return next.phaseTick >= RESULT_TICKS ? nextKick(next) : next;
};

export const outcomeOf = (state: SpotState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const scoreOf = (state: SpotState): PerSeat<number> => state.goals;

export const viewOf = (state: SpotState, seat: Seat): SpotView => {
  const kicker = kickerOf(state);
  const open = state.phase === "commit";
  const mine = roleOf(state, seat) === "kicker" ? state.kickLock : state.diveLock;
  return {
    you: seat,
    tick: state.tick,
    phase: state.phase,
    elapsed: state.phaseTick,
    kickIndex: state.n,
    replay: state.replay,
    kicker,
    role: roleOf(state, seat),
    locked: { p1: lockedBy(state, "p1"), p2: lockedBy(state, "p2") },
    mine: open ? mine : null,
    current: open ? null : (state.history[state.history.length - 1] ?? null),
    // the open kick is not in the history yet, so the rival's lock cannot leak through it
    history: state.history,
    goals: state.goals,
    winner: state.winner,
  };
};
