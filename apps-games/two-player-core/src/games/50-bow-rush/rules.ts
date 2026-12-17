import type { PerSeat, Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import { FIZZLE_STEPS, GUARD_STEPS, LANE_WIDTH, LOAD_STEPS, TUNING } from "./constants";
import { isLoaded, stepLane } from "./lane";
import { startDisc } from "./schedule";
import type { BowAction, BowState, BowView, Lane } from "./types";

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const freshLane = (schedule: number): Lane => ({
  bowX: LANE_WIDTH / 2,
  drawStart: null,
  readyAt: 0,
  lockUntil: 0,
  arrow: null,
  discs: [0, 1, 2].map((row) => startDisc(schedule, row)),
  targets: 0,
  shots: 0,
  hits: 0,
});

/** The goal comes from `options.targetGoal` when it is a whole number of at least 1. */
const goalFrom = (options: InitContext["options"]): number => {
  const wanted = options.targetGoal;
  return typeof wanted === "number" && Number.isInteger(wanted) && wanted >= 1
    ? wanted
    : TUNING.targetGoal;
};

export const initBow = (context: InitContext): BowState => {
  const schedule = context.rng.int(0x7fffffff);
  return {
    tick: 0,
    goal: goalFrom(context.options),
    schedule,
    firstSeat: context.firstSeat,
    lanes: { p1: freshLane(schedule), p2: freshLane(schedule) },
    winner: null,
  };
};

const isAction = (action: unknown): action is BowAction => {
  if (typeof action !== "object" || action === null) return false;
  const { type } = action as { type?: unknown };
  if (type === "draw") return Number.isFinite((action as { x?: unknown }).x);
  return type === "release" || type === "cancel";
};

export const isLegalBow = (state: BowState, seat: Seat, action: BowAction): boolean => {
  if (state.winner !== null || !isAction(action)) return false;
  if (action.type === "draw") return true;
  return state.lanes[seat].drawStart !== null;
};

const withLane = (state: BowState, seat: Seat, lane: Lane): BowState => ({
  ...state,
  lanes: { ...state.lanes, [seat]: lane },
});

export const applyBow = (state: BowState, seat: Seat, action: BowAction): BowState => {
  if (!isLegalBow(state, seat, action)) {
    throw new Error(`bow rush: ${seat} cannot play ${JSON.stringify(action)} now`);
  }
  const lane = state.lanes[seat];
  const { tick } = state;
  if (action.type === "draw") {
    const drawStart = lane.drawStart ?? Math.max(tick, lane.lockUntil);
    return withLane(state, seat, { ...lane, bowX: clamp(action.x, 0, LANE_WIDTH), drawStart });
  }
  if (action.type === "cancel") return withLane(state, seat, { ...lane, drawStart: null });
  if (isLoaded(lane, tick)) {
    const arrow = { x: lane.bowX, flown: 0 };
    return withLane(state, seat, { ...lane, drawStart: null, arrow, shots: lane.shots + 1 });
  }
  return withLane(state, seat, {
    ...lane,
    drawStart: null,
    lockUntil: tick + FIZZLE_STEPS,
    shots: lane.shots + 1,
  });
};

const SEAT_ORDER: Record<Seat, readonly [Seat, Seat]> = { p1: ["p1", "p2"], p2: ["p2", "p1"] };

/** One fixed step. Lanes run in `firstSeat` order, so a same-step tie goes to that seat. */
export const stepBow = (state: BowState): BowState => {
  if (state.winner !== null) return state;
  const tick = state.tick + 1;
  let winner: Seat | null = null;
  const lanes = { ...state.lanes };
  for (const seat of SEAT_ORDER[state.firstSeat]) {
    const { lane } = stepLane(lanes[seat], tick, state.schedule);
    lanes[seat] = lane;
    if (winner === null && lane.targets >= state.goal) winner = seat;
  }
  if (winner === null && tick >= GUARD_STEPS && lanes.p1.targets !== lanes.p2.targets) {
    winner = lanes.p1.targets > lanes.p2.targets ? "p1" : "p2";
  }
  return { ...state, tick, lanes, winner };
};

export const outcomeBow = (state: BowState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const scoreBow = (state: BowState): PerSeat<number> => ({
  p1: state.lanes.p1.targets,
  p2: state.lanes.p2.targets,
});

export const viewBow = (state: BowState, seat: Seat): BowView => {
  const lane = state.lanes[seat];
  const { tick } = state;
  return {
    you: seat,
    tick,
    goal: state.goal,
    targets: scoreBow(state),
    bowX: lane.bowX,
    discs: lane.discs,
    arrow: lane.arrow,
    drawing: lane.drawStart !== null,
    drawSteps: lane.drawStart === null ? 0 : clamp(tick - lane.drawStart, 0, LOAD_STEPS),
    loaded: isLoaded(lane, tick),
    locked: tick < lane.lockUntil,
    shots: lane.shots,
    hits: lane.hits,
    winner: state.winner,
  };
};
