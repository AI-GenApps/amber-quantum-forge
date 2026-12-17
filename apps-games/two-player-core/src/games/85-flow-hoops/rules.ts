import type { Rng } from "@web-games/kit";
import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import type { RoundOutcome, StepContext } from "../../match/types";
import {
  COOLDOWN_TICKS,
  GUARD_TICKS,
  NEXT_BALL_TICKS,
  PUSH_X,
  PUSH_Y,
  REST_BAND,
  REST_TICKS,
  RIM_LEFT,
  RIM_RIGHT,
  RIM_Y,
  START_Y,
  TARGET_POINTS,
  WAITING_BALLS,
} from "./constants";
import { buildFlips, buildStarts, currentAt, turnsIn } from "./current";
import { stepTank } from "./tank";
import type { FlowState, FlowView, Mover, PushAction, Tank, TankEvent, TankView } from "./types";

const dealt = (starts: readonly number[], index: number): Mover => ({
  x: starts[index % starts.length] as number,
  y: START_Y,
  vx: 0,
  vy: 0,
});

const freshTank = (starts: readonly number[]): Tank => ({
  ball: dealt(starts, 0),
  spawnIn: 0,
  dealt: 1,
  resting: 0,
  cooldown: { left: 0, right: 0 },
  count: 0,
  events: [],
});

/** A fresh round: both tanks deal the same balls from one seeded list, and share one current. */
export const initFlow = (rng: Rng): FlowState => {
  const starts = buildStarts(rng);
  const flips = buildFlips(rng);
  return {
    tick: 0,
    tanks: { p1: freshTank(starts), p2: freshTank(starts) },
    starts,
    flips,
    sign: rng.chance(0.5) ? 1 : -1,
    result: null,
  };
};

const isAction = (action: unknown): action is PushAction => {
  if (typeof action !== "object" || action === null) return false;
  const { type, seat, side } = action as { type?: unknown; seat?: unknown; side?: unknown };
  if (seat !== undefined && seat !== "p1" && seat !== "p2") return false;
  return type === "push" && (side === "left" || side === "right");
};

/** A push is legal while the match runs, for the seat that sends it, once the button has cooled down. */
export const isLegalPush = (state: FlowState, seat: Seat, action: PushAction): boolean =>
  isAction(action) &&
  (seat === "p1" || seat === "p2") &&
  state.result === null &&
  (action.seat === undefined || action.seat === seat) &&
  state.tanks[seat].cooldown[action.side] === 0;

/** A push gives the ball (if there is one) an up-and-sideways kick: left goes right, right goes left. */
export const applyPush = (state: FlowState, seat: Seat, action: PushAction): FlowState => {
  if (!isLegalPush(state, seat, action)) {
    throw new Error(`flow hoops: ${seat} cannot push ${String((action as PushAction)?.side)} now`);
  }
  const tank = state.tanks[seat];
  const sign = action.side === "left" ? 1 : -1;
  const ball: Mover | null =
    tank.ball === null
      ? null
      : { ...tank.ball, vx: tank.ball.vx + sign * PUSH_X, vy: tank.ball.vy + PUSH_Y };
  const next: Tank = {
    ...tank,
    ball,
    cooldown: { ...tank.cooldown, [action.side]: COOLDOWN_TICKS },
    events: [...tank.events, "push"],
  };
  return { ...state, tanks: { ...state.tanks, [seat]: next } };
};

/** True when the ball's centre went up through the rim line inside the hoop's opening. */
const throughHoop = (before: Mover, after: Mover): boolean =>
  before.y > RIM_Y && after.y <= RIM_Y && after.x > RIM_LEFT && after.x < RIM_RIGHT;

const cool = (tank: Tank): Tank["cooldown"] => ({
  left: Math.max(0, tank.cooldown.left - 1),
  right: Math.max(0, tank.cooldown.right - 1),
});

/** One tank for one step: the next ball arrives, or the ball flows, scores, or is put back. */
const stepOne = (tank: Tank, state: FlowState, current: number, rng: Rng): Tank => {
  const base = { ...tank, cooldown: cool(tank), events: [] as TankEvent[] };
  if (tank.ball === null) {
    const spawnIn = tank.spawnIn - 1;
    if (spawnIn > 0) return { ...base, spawnIn };
    return {
      ...base,
      ball: dealt(state.starts, tank.dealt),
      spawnIn: 0,
      dealt: tank.dealt + 1,
      resting: 0,
      events: ["spawn"],
    };
  }
  const moved = stepTank(tank.ball, current, state.tick, rng);
  const events: TankEvent[] = moved.bounced ? ["bounce"] : [];
  if (throughHoop(tank.ball, moved.ball)) {
    return {
      ...base,
      ball: null,
      spawnIn: NEXT_BALL_TICKS,
      count: tank.count + 1,
      resting: 0,
      events: [...events, "score"],
    };
  }
  const onBottom = moved.ball.y >= START_Y - REST_BAND && Math.abs(moved.ball.vy) < 6;
  const resting = onBottom ? tank.resting + 1 : 0;
  if (resting >= REST_TICKS) {
    return {
      ...base,
      ball: dealt(state.starts, tank.dealt),
      dealt: tank.dealt + 1,
      resting: 0,
      events: [...events, "replace"],
    };
  }
  return { ...base, ball: moved.ball, resting, events };
};

/** Who wins once a tank reaches the target, or the guard runs out; null while the match goes on. */
export const resultOf = (counts: PerSeat<number>, tick: number): Seat | "draw" | null => {
  const done1 = counts.p1 >= TARGET_POINTS;
  const done2 = counts.p2 >= TARGET_POINTS;
  if (done1 && done2) return "draw";
  if (done1) return "p1";
  if (done2) return "p2";
  if (tick < GUARD_TICKS) return null;
  if (counts.p1 === counts.p2) return "draw";
  return counts.p1 > counts.p2 ? "p1" : "p2";
};

/** One fixed step: both tanks run on the same current. */
export const stepFlow = (state: FlowState, { rng }: StepContext): FlowState => {
  if (state.result !== null) return state;
  const current = currentAt(state.flips, state.sign, state.tick);
  const tanks = {
    p1: stepOne(state.tanks.p1, state, current, rng),
    p2: stepOne(state.tanks.p2, state, current, rng),
  };
  const tick = state.tick + 1;
  return {
    ...state,
    tick,
    tanks,
    result: resultOf({ p1: tanks.p1.count, p2: tanks.p2.count }, tick),
  };
};

export const outcomeOf = (state: FlowState): RoundOutcome | null =>
  state.result === null ? null : { winner: state.result };

export const scoreOf = (state: FlowState): PerSeat<number> => ({
  p1: state.tanks.p1.count,
  p2: state.tanks.p2.count,
});

const tankView = (tank: Tank): TankView => ({
  ball: tank.ball,
  waiting: WAITING_BALLS,
  cooldown: tank.cooldown,
  count: tank.count,
  events: tank.events,
});

export const viewOf = (state: FlowState, seat: Seat): FlowView => ({
  you: seat,
  tick: state.tick,
  me: tankView(state.tanks[seat]),
  rival: tankView(state.tanks[otherSeat(seat)]),
  current: currentAt(state.flips, state.sign, state.tick),
  currentFor: turnsIn(state.flips, state.tick),
  target: TARGET_POINTS,
  guardLeft: Math.max(0, GUARD_TICKS - state.tick),
  result: state.result,
});
