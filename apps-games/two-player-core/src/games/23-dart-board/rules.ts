import type { Point } from "../../input/geometry";
import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import { distanceOf, segmentAt, sightBase, swayAt } from "./board";
import {
  AUTO_RELEASE_STEPS,
  BEAT_STEPS,
  DARTS_PER_TURN,
  MAX_THROWS,
  MIN_DRAG,
  START_SCORE,
  TALLY_STEPS,
} from "./constants";
import { decideRound, decideSudden, needsSudden, suddenStart, turnPoints } from "./turns";
import type { DartAction, DartState, DartView, Press, Throw } from "./types";

export const initDart = (context: InitContext): DartState => {
  const { rng, firstSeat } = context;
  const wanted = context.options.startScore;
  const startScore =
    typeof wanted === "number" && Number.isInteger(wanted) && wanted > 0 ? wanted : START_SCORE;
  const phases = Array.from({ length: MAX_THROWS }, () => ({
    x: rng.float(0, 2 * Math.PI),
    y: rng.float(0, 2 * Math.PI),
  }));
  return {
    tick: 0,
    firstSeat,
    startScore,
    phases,
    thrown: 0,
    round: 1,
    turnSeat: firstSeat,
    dartNo: 0,
    phase: "aim",
    phaseTick: 0,
    beatLength: BEAT_STEPS,
    press: null,
    remaining: { p1: startScore, p2: startScore },
    turnStart: startScore,
    turnDarts: [],
    throws: [],
    finished: { p1: null, p2: null },
    sudden: null,
    winner: null,
  };
};

export const thrower = (state: DartState): Seat => state.turnSeat;

/** The sight now: the finger's sight point plus the hand sway. Null when not aiming. */
export const sightNow = (state: DartState): Point | null => {
  if (state.phase !== "aim") return null;
  const base = state.press ? sightBase(state.press.dx, state.press.dy) : { x: 0, y: 0 };
  const sway = swayAt(
    state.phases[state.thrown] ?? { x: 0, y: 0 },
    state.phaseTick,
    state.press?.held ?? 0,
  );
  return { x: base.x + sway.x, y: base.y + sway.y };
};

const isAction = (action: unknown): action is DartAction => {
  if (typeof action !== "object" || action === null) return false;
  const { type } = action as { type?: unknown };
  if (type === "aim") {
    const { dx, dy } = action as { dx?: unknown; dy?: unknown };
    return Number.isFinite(dx) && Number.isFinite(dy);
  }
  return type === "release" || type === "cancel";
};

export const isLegalDart = (state: DartState, seat: Seat, action: DartAction): boolean => {
  if (state.phase !== "aim" || seat !== state.turnSeat || !isAction(action)) return false;
  return action.type === "aim" || state.press !== null;
};

/** The dart leaves at the current sight and the score is checked at once. */
const fire = (state: DartState): DartState => {
  const seat = state.turnSeat;
  const spot = sightNow(state) ?? { x: 0, y: 0 };
  const segment = segmentAt(spot);
  const sudden = state.sudden !== null;
  const after = state.remaining[seat] - segment.value;
  const bust = !sudden && after < 0;
  const finish = !sudden && after === 0;
  const dart: Throw = {
    ...segment,
    seat,
    index: state.thrown,
    round: state.round,
    no: sudden ? 1 : state.dartNo + 1,
    x: spot.x,
    y: spot.y,
    dist: distanceOf(spot),
    bust,
    finish,
    sudden,
  };
  const remaining: PerSeat<number> =
    sudden || bust ? state.remaining : { ...state.remaining, [seat]: after };
  const finished = finish ? { ...state.finished, [seat]: segment.value } : state.finished;
  const turnOver = sudden || bust || finish || state.dartNo + 1 >= DARTS_PER_TURN;
  return {
    ...state,
    thrown: state.thrown + 1,
    press: null,
    phase: "beat",
    phaseTick: 0,
    beatLength: turnOver ? TALLY_STEPS : BEAT_STEPS,
    remaining: bust ? { ...remaining, [seat]: state.turnStart } : remaining,
    finished,
    turnDarts: [...state.turnDarts, dart],
    throws: [...state.throws, dart],
    sudden: state.sudden && {
      ...state.sudden,
      dist: { ...state.sudden.dist, [seat]: dart.dist },
    },
  };
};

export const applyDart = (state: DartState, seat: Seat, action: DartAction): DartState => {
  if (!isLegalDart(state, seat, action)) {
    throw new Error(`dart board: ${seat} cannot play ${JSON.stringify(action)} now`);
  }
  if (action.type === "aim") {
    const travel = Math.max(state.press?.travel ?? 0, Math.hypot(action.dx, action.dy));
    const press: Press = { dx: action.dx, dy: action.dy, travel, held: state.press?.held ?? 0 };
    return { ...state, press };
  }
  if (action.type === "cancel") return { ...state, press: null };
  // a drag shorter than the minimum is not a throw: the press is dropped and can be retried
  if ((state.press?.travel ?? 0) < MIN_DRAG) return { ...state, press: null };
  return fire(state);
};

/** Hands the board to `seat` for a new turn (one dart in sudden death). */
const startTurn = (state: DartState, seat: Seat, round: number): DartState => ({
  ...state,
  round,
  turnSeat: seat,
  dartNo: 0,
  phase: "aim",
  phaseTick: 0,
  turnStart: state.remaining[seat],
  turnDarts: [],
});

const declare = (state: DartState, winner: NonNullable<DartState["winner"]>): DartState => ({
  ...state,
  phase: "over",
  winner,
});

/** Runs when a sudden death dart's beat ends: the second seat throws, then the two are compared. */
const afterSudden = (state: DartState, sudden: NonNullable<DartState["sudden"]>): DartState => {
  if (state.turnSeat === state.firstSeat)
    return startTurn(state, otherSeat(state.firstSeat), state.round);
  const { winner, next } = decideSudden(sudden);
  if (winner !== null) return declare(state, winner);
  return startTurn({ ...state, sudden: next }, state.firstSeat, state.round);
};

/** Runs when a beat that ended a turn runs out: the other seat throws, or the round is judged. */
const afterTurn = (state: DartState): DartState => {
  if (state.turnSeat === state.firstSeat) {
    return startTurn(state, otherSeat(state.firstSeat), state.round);
  }
  const winner = decideRound(state.finished, state.remaining, state.round);
  if (winner !== null) return declare(state, winner);
  if (needsSudden(state.finished)) {
    return startTurn({ ...state, sudden: suddenStart(1) }, state.firstSeat, state.round);
  }
  return startTurn(state, state.firstSeat, state.round + 1);
};

const endBeat = (state: DartState): DartState => {
  if (state.sudden) return afterSudden(state, state.sudden);
  const last = state.turnDarts[state.turnDarts.length - 1];
  const turnOver = !last || last.bust || last.finish || state.dartNo + 1 >= DARTS_PER_TURN;
  if (turnOver) return afterTurn(state);
  return { ...state, dartNo: state.dartNo + 1, phase: "aim", phaseTick: 0 };
};

/** One fixed step: the sway and the turn clock run, a held dart lets go after 8 s, beats end. */
export const stepDart = (state: DartState): DartState => {
  if (state.phase === "over") return state;
  const tick = state.tick + 1;
  if (state.phase === "beat") {
    if (state.phaseTick + 1 < state.beatLength) {
      return { ...state, tick, phaseTick: state.phaseTick + 1 };
    }
    return { ...endBeat(state), tick };
  }
  const press = state.press ? { ...state.press, held: state.press.held + 1 } : null;
  const next = { ...state, tick, phaseTick: state.phaseTick + 1, press };
  return press !== null && press.held >= AUTO_RELEASE_STEPS ? fire(next) : next;
};

export const outcomeDart = (state: DartState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const scoreDart = (state: DartState): PerSeat<number> => state.remaining;

export const viewDart = (state: DartState, seat: Seat): DartView => {
  const who = state.turnSeat;
  const aiming = state.phase === "aim";
  const sight = sightNow(state);
  return {
    you: seat,
    tick: state.tick,
    phase: state.phase,
    round: state.round,
    thrower: who,
    yourTurn: aiming && who === seat,
    dartNo: state.sudden ? 0 : state.dartNo,
    sudden: state.sudden !== null,
    remaining: state.remaining,
    turnScore: turnPoints(state.turnDarts),
    turnDarts: state.turnDarts,
    lastThrow: state.throws[state.throws.length - 1] ?? null,
    finished: state.finished,
    turnAge: aiming ? state.phaseTick : 0,
    press: aiming && who === seat ? state.press : null,
    sight: who === seat ? sight : null,
    rivalSight: who === seat ? null : sight,
    winner: state.winner,
  };
};
