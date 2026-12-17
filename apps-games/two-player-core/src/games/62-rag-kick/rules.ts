import type { Rng } from "@web-games/kit";
import type { PerSeat, Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import {
  canHop,
  contactOf,
  cooledAfter,
  type Facing,
  hitBall,
  standing,
  startHop,
  stepAvatar,
} from "./avatar";
import { stepBall } from "./ball";
import { BALL_START, FIELD_W, NUDGE, ROUND_TICKS, START_X, WALL_H } from "./constants";
import type { Avatar, Mover, RagAction, RagState } from "./types";

const FACING: Readonly<Record<Seat, Facing>> = { p1: 1, p2: -1 };

/**
 * A fresh round with the dropped ball drifting toward the end of `toward`. Without `toward`, a
 * seeded coin picks the end, so the round's first seat gets no edge.
 */
export const startRound = (rng: Rng, toward?: Seat): RagState => {
  const nudge = rng.float(NUDGE.low, NUDGE.high);
  const end: Seat = toward ?? (rng.chance(0.5) ? "p1" : "p2");
  return {
    tick: 0,
    ball: { ...BALL_START, vx: end === "p1" ? -nudge : nudge, vy: 0 },
    avatars: { p1: standing(START_X.p1), p2: standing(START_X.p2) },
    result: null,
  };
};

export const initialState = ({ rng }: InitContext): RagState => startRound(rng);

const isHop = (action: unknown): action is RagAction => {
  if (typeof action !== "object" || action === null) return false;
  const { type, seat, dir } = action as { type?: unknown; seat?: unknown; dir?: unknown };
  if (seat !== undefined && seat !== "p1" && seat !== "p2") return false;
  return type === "hop" && (dir === 1 || dir === -1);
};

/** A hop is legal while the round runs and the sender's avatar is on the ground and recovered. */
export const isLegalInput = (state: RagState, seat: Seat, action: RagAction): boolean =>
  isHop(action) &&
  state.result === null &&
  (action.seat === undefined || action.seat === seat) &&
  canHop(state.avatars[seat]);

export const applyInput = (state: RagState, seat: Seat, action: RagAction): RagState => {
  if (!isLegalInput(state, seat, action)) {
    throw new Error(`rag kick: ${seat} cannot hop now`);
  }
  const avatars = {
    ...state.avatars,
    [seat]: startHop(state.avatars[seat], action.dir, FACING[seat]),
  };
  return { ...state, avatars };
};

/** The ball crossing an end line at the scoring height or higher scores for the seat at the other end. */
export const goalOf = (ball: Mover): Seat | null => {
  if (ball.y < WALL_H) return null;
  if (ball.x > FIELD_W) return "p1";
  return ball.x < 0 ? "p2" : null;
};

/**
 * Each avatar's ready part that overlaps the ball hits it. The later hit sets the ball's flight, so
 * when both seats touch the ball on one step a seeded coin picks the order; otherwise seat 1 would
 * lose every shared touch (decision F-9).
 */
const strikes = (
  avatars: PerSeat<Avatar>,
  ball: Mover,
  rng: Rng,
): { avatars: PerSeat<Avatar>; ball: Mover } => {
  let current = ball;
  const next = { ...avatars };
  const both =
    contactOf(avatars.p1, FACING.p1, ball) !== null &&
    contactOf(avatars.p2, FACING.p2, ball) !== null;
  const order = both && rng.chance(0.5) ? (["p2", "p1"] as const) : (["p1", "p2"] as const);
  for (const seat of order) {
    const hit = contactOf(next[seat], FACING[seat], current);
    if (hit === null) continue;
    current = hitBall(next[seat], FACING[seat], hit);
    next[seat] = cooledAfter(next[seat], hit);
  }
  return { avatars: next, ball: current };
};

/** One fixed step: avatars hop, the ball flies, parts strike it, then a goal or the clock decides the round. */
export const stepRag = (state: RagState, rng: Rng): RagState => {
  if (state.result !== null) return state;
  const moved: PerSeat<Avatar> = {
    p1: stepAvatar(state.avatars.p1),
    p2: stepAvatar(state.avatars.p2),
  };
  const struck = strikes(moved, stepBall(state.ball, rng), rng);
  const tick = state.tick + 1;
  const scorer = goalOf(struck.ball);
  const result = scorer ?? (tick >= ROUND_TICKS ? "draw" : null);
  return { tick, ball: struck.ball, avatars: struck.avatars, result };
};

export const outcomeOf = (state: RagState): RoundOutcome | null =>
  state.result === null ? null : { winner: state.result };
