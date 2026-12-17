import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome, StepContext } from "../../match/types";
import {
  AIM_STEPS,
  BEAT_STEPS,
  FRAMES,
  PIN_COUNT,
  ROLL_CAP_STEPS,
  ROLL_OFF_ATTEMPTS,
} from "./constants";
import {
  downPins,
  FULL_RACK,
  gutterParams,
  isRollSwipe,
  isSettled,
  rollParams,
  standingAfter,
  startRoll,
  stepRoll,
} from "./lane";
import { nextRoll, scoreCard, totalOf } from "./scoring";
import type {
  BowlAction,
  BowlState,
  BowlView,
  PinView,
  RollOff,
  RollParams,
  RollRecord,
} from "./types";

export const initBowling = (context: InitContext): BowlState => ({
  tick: 0,
  firstSeat: context.firstSeat,
  stage: "aim",
  stageTick: 0,
  seat: context.firstSeat,
  rolls: { p1: [], p2: [] },
  standing: { p1: FULL_RACK, p2: FULL_RACK },
  sim: null,
  rollOff: null,
  last: null,
  rollSeq: 0,
  winner: null,
});

const isAction = (action: unknown): action is BowlAction => {
  if (typeof action !== "object" || action === null) return false;
  const roll = action as Record<string, unknown>;
  return (
    roll.type === "roll" &&
    ["x", "dx", "dy", "curve", "speed"].every((key) => typeof roll[key] === "number")
  );
};

/** A roll is legal for the seat to roll, while it aims, with a swipe the lane accepts. */
export const isLegalBowling = (state: BowlState, seat: Seat, action: BowlAction): boolean =>
  state.stage === "aim" && seat === state.seat && isAction(action) && isRollSwipe(action);

/** Starts a roll: the ball leaves the foul line and the pins of this seat's lane are in play. */
const launch = (state: BowlState, params: RollParams): BowlState => ({
  ...state,
  stage: "roll",
  stageTick: 0,
  sim: startRoll(state.standing[state.seat], params),
  rollSeq: state.rollSeq + 1,
  last: null,
});

export const applyBowling = (state: BowlState, seat: Seat, action: BowlAction): BowlState => {
  if (!isLegalBowling(state, seat, action)) {
    throw new Error(`ten pin bowling: ${seat} cannot play ${JSON.stringify(action)} now`);
  }
  return launch(state, rollParams(action));
};

/** Settles a roll's pins: a strike clears a full rack, a spare clears what was left. */
const recordOf = (
  seat: Seat,
  before: readonly boolean[],
  pins: number,
  gutter: boolean,
): RollRecord => {
  const full = before.every(Boolean);
  return {
    seat,
    pins,
    strike: full && pins === PIN_COUNT,
    spare: !full && pins > 0 && pins === before.filter(Boolean).length,
    gutter,
  };
};

/** The roll has settled: pins are counted, the lane is tidied and the result beat starts. */
const settle = (state: BowlState): BowlState => {
  const sim = state.sim;
  if (sim === null) return state;
  const seat = state.seat;
  const pins = downPins(sim).length;
  const rolls: PerSeat<readonly number[]> = state.rollOff
    ? state.rolls
    : { ...state.rolls, [seat]: [...state.rolls[seat], pins] };
  const rollOff: RollOff | null = state.rollOff && {
    ...state.rollOff,
    pins: { ...state.rollOff.pins, [seat]: pins },
  };
  return {
    ...state,
    stage: "beat",
    stageTick: 0,
    sim: null,
    standing: { ...state.standing, [seat]: standingAfter(sim) },
    rolls,
    rollOff,
    last: recordOf(seat, state.standing[seat], pins, sim.gutter),
  };
};

const declare = (state: BowlState, winner: NonNullable<BowlState["winner"]>): BowlState => ({
  ...state,
  stage: "over",
  stageTick: 0,
  winner,
});

const toAim = (state: BowlState, seat: Seat, standing: readonly boolean[]): BowlState => ({
  ...state,
  stage: "aim",
  stageTick: 0,
  seat,
  standing: { ...state.standing, [seat]: standing },
});

/** After the regulation frames: the higher total wins, equal totals go to the roll-off. */
const afterRegulation = (state: BowlState): BowlState => {
  const one = totalOf(state.rolls.p1);
  const two = totalOf(state.rolls.p2);
  if (one !== two) return declare(state, one > two ? "p1" : "p2");
  return toAim(
    { ...state, rollOff: { attempt: 1, pins: { p1: null, p2: null } } },
    state.firstSeat,
    FULL_RACK,
  );
};

/** After a roll-off roll: the second seat rolls, then the pins are compared, again if level. */
const afterRollOff = (state: BowlState, rollOff: RollOff): BowlState => {
  if (rollOff.pins[state.firstSeat] !== null && rollOff.pins[otherSeat(state.firstSeat)] === null) {
    return toAim(state, otherSeat(state.firstSeat), FULL_RACK);
  }
  const { p1, p2 } = rollOff.pins;
  if (p1 !== null && p2 !== null && p1 !== p2) return declare(state, p1 > p2 ? "p1" : "p2");
  if (rollOff.attempt >= ROLL_OFF_ATTEMPTS) return declare(state, "draw");
  return toAim(
    { ...state, rollOff: { attempt: rollOff.attempt + 1, pins: { p1: null, p2: null } } },
    state.firstSeat,
    FULL_RACK,
  );
};

/** Whose roll comes next in regulation, and on which pins; null when both cards are full. */
const nextInRegulation = (
  state: BowlState,
): { readonly seat: Seat; readonly standing: readonly boolean[] } | null => {
  const seat = state.seat;
  const mine = nextRoll(state.rolls[seat]);
  // a frame in progress (a second roll, or bonus rolls in the last frame) stays with the seat
  if (mine !== null && mine.rollNo > 0) {
    return { seat, standing: mine.fresh ? FULL_RACK : state.standing[seat] };
  }
  // the frame is done: the first seat hands over to the second, the second starts the next frame
  const next = seat === state.firstSeat ? otherSeat(seat) : state.firstSeat;
  return nextRoll(state.rolls[next]) === null ? null : { seat: next, standing: FULL_RACK };
};

/** The result beat is over: the next roll, the next seat, the roll-off or the final result. */
const endBeat = (state: BowlState): BowlState => {
  if (state.rollOff) return afterRollOff(state, state.rollOff);
  const next = nextInRegulation(state);
  if (next === null) return afterRegulation(state);
  return toAim(state, next.seat, next.standing);
};

/** A roll that the player never made: the ball goes down the gutter and no pin falls. */
const timedOut = (state: BowlState): BowlState => launch(state, gutterParams());

export const stepBowling = (state: BowlState, context: StepContext): BowlState => {
  if (state.stage === "over") return state;
  const next = { ...state, tick: state.tick + 1, stageTick: state.stageTick + 1 };
  if (state.stage === "aim") return next.stageTick >= AIM_STEPS ? timedOut(next) : next;
  if (state.stage === "beat") return next.stageTick >= BEAT_STEPS ? endBeat(next) : next;
  const sim = state.sim === null ? null : stepRoll(state.sim, context.rng);
  const rolled = { ...next, sim };
  return sim !== null && (isSettled(sim) || next.stageTick >= ROLL_CAP_STEPS)
    ? settle(rolled)
    : rolled;
};

export const outcomeBowling = (state: BowlState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const scoreBowling = (state: BowlState): PerSeat<number> => ({
  p1: totalOf(state.rolls.p1),
  p2: totalOf(state.rolls.p2),
});

export const viewBowling = (state: BowlState, seat: Seat): BowlView => {
  const aiming = state.stage === "aim";
  const settled = state.stage === "beat" || state.stage === "over";
  // the roll in progress, or during the beat the roll just made
  const rolled = state.rolls[state.seat];
  const here = state.rollOff
    ? null
    : nextRoll(settled && rolled.length > 0 ? rolled.slice(0, -1) : rolled);
  const pins: PinView[] = (state.sim?.pins ?? []).map((pin) => ({
    slot: pin.slot,
    x: pin.x,
    y: pin.y,
    standing: pin.present && !pin.down,
  }));
  return {
    you: seat,
    tick: state.tick,
    stage: state.stage,
    turnSeat: state.seat,
    yourTurn: aiming && state.seat === seat,
    frame: state.rollOff || here === null ? (state.rollOff ? 0 : FRAMES) : here.frame + 1,
    rollNo: here === null ? 1 : here.rollNo + 1,
    attempt: state.rollOff?.attempt ?? 0,
    standing: state.standing,
    pins,
    ball: state.sim?.ball ? { x: state.sim.ball.x, y: state.sim.ball.y } : null,
    cards: { p1: scoreCard(state.rolls.p1), p2: scoreCard(state.rolls.p2) },
    totals: scoreBowling(state),
    last: state.last,
    aimAge: aiming ? state.stageTick : 0,
    rollSeq: state.rollSeq,
    rollOffPins: state.rollOff?.pins ?? null,
    winner: state.winner,
  };
};
