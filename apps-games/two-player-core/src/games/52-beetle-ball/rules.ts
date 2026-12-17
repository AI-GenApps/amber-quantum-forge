import type { Rng } from "@web-games/kit";
import type { PerSeat, Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import {
  BALL_START,
  BASE_LEFT,
  BASE_LINE,
  BASE_RIGHT,
  BEETLE_R,
  DRAW_MARGIN,
  MITES,
  NUDGE_AT,
  NUDGE_SPEED,
  ROUND_TICKS,
  SHOVE,
  START,
  STUN_TICKS,
  WARN_R,
} from "./constants";
import { contain, stepTable } from "./table";
import type { Beetle, BeetleAction, BeetleState, Mover, Vec } from "./types";

const ZERO: Vec = { x: 0, y: 0 };

const startBeetle = (seat: Seat): Beetle => ({ ...START[seat], vx: 0, vy: 0, stun: 0 });

/** The ball's seeded nudge: 6 units per second toward the seat that moves first this round. */
const nudgeFor = (rng: Rng, firstSeat: Seat): Vec => {
  const x = rng.float(-NUDGE_SPEED / 2, NUDGE_SPEED / 2);
  const y = Math.sqrt(NUDGE_SPEED * NUDGE_SPEED - x * x);
  return { x, y: firstSeat === "p1" ? y : 0 - y };
};

export const initBeetles = (rng: Rng, firstSeat: Seat): BeetleState => ({
  tick: 0,
  ball: { ...BALL_START, vx: 0, vy: 0 },
  beetles: { p1: startBeetle("p1"), p2: startBeetle("p2") },
  sticks: { p1: ZERO, p2: ZERO },
  nudge: nudgeFor(rng, firstSeat),
  result: null,
});

/** A seat's stick (x right, y up on its own screen) as an arena vector: seat 2 sits turned half a turn. */
export const stickToWorld = (seat: Seat, x: number, y: number): Vec => {
  const cx = Math.min(1, Math.max(-1, x));
  const cy = Math.min(1, Math.max(-1, y));
  const length = Math.hypot(cx, cy);
  const scale = length > 1 ? 1 / length : 1;
  return seat === "p1" ? { x: cx * scale, y: -cy * scale } : { x: -cx * scale, y: cy * scale };
};

const isAction = (action: unknown): action is BeetleAction => {
  if (typeof action !== "object" || action === null) return false;
  const { type, seat } = action as { type?: unknown; seat?: unknown };
  if (seat !== undefined && seat !== "p1" && seat !== "p2") return false;
  if (type === "release") return true;
  const { x, y } = action as { x?: unknown; y?: unknown };
  return (
    type === "steer" &&
    typeof x === "number" &&
    typeof y === "number" &&
    Number.isFinite(x) &&
    Number.isFinite(y)
  );
};

/** A steer or release is legal while the round runs, for the seat that sends it. */
export const isLegalInput = (state: BeetleState, seat: Seat, action: BeetleAction): boolean =>
  isAction(action) && state.result === null && (action.seat === undefined || action.seat === seat);

export const applyInput = (state: BeetleState, seat: Seat, action: BeetleAction): BeetleState => {
  if (!isLegalInput(state, seat, action)) {
    throw new Error(
      `beetle ball: ${seat} cannot send ${String((action as BeetleAction)?.type)} now`,
    );
  }
  const stick = action.type === "release" ? ZERO : stickToWorld(seat, action.x, action.y);
  return { ...state, sticks: { ...state.sticks, [seat]: stick } };
};

/** A beetle that comes within a mite's warning radius is stunned and shoved 8 units out of it. */
export const scare = (beetle: Beetle): Beetle => {
  if (beetle.stun > 0) return beetle;
  for (const mite of MITES) {
    const dx = beetle.x - mite.x;
    const dy = beetle.y - mite.y;
    const gap = Math.hypot(dx, dy);
    if (gap >= WARN_R) continue;
    // exactly on the mite: shove toward the middle of the arena
    const ux = gap === 0 ? Math.sign(50 - mite.x) : dx / gap;
    const uy = gap === 0 ? Math.sign(80 - mite.y) : dy / gap;
    const shoved = contain(
      { x: mite.x + ux * (WARN_R + SHOVE), y: mite.y + uy * (WARN_R + SHOVE), vx: 0, vy: 0 },
      BEETLE_R,
    );
    return { ...shoved, stun: STUN_TICKS };
  }
  return beetle;
};

const inBase = (ball: Mover): Seat | null => {
  if (ball.x < BASE_LEFT || ball.x > BASE_RIGHT) return null;
  if (ball.y >= BASE_LINE.p1) return "p1";
  if (ball.y <= BASE_LINE.p2) return "p2";
  return null;
};

/** At the whistle the seat whose base the ball is nearer to wins; nearly level is a drawn replay. */
export const timeUp = (ball: Mover): Seat | "draw" => {
  const toP1 = Math.abs(BASE_LINE.p1 - ball.y);
  const toP2 = Math.abs(ball.y - BASE_LINE.p2);
  if (Math.abs(toP1 - toP2) < DRAW_MARGIN) return "draw";
  return toP1 < toP2 ? "p1" : "p2";
};

const decide = (ball: Mover, tick: number): BeetleState["result"] => {
  const scorer = inBase(ball);
  if (scorer !== null) return scorer;
  return tick >= ROUND_TICKS ? timeUp(ball) : null;
};

/**
 * One fixed step: the nudge at 1 s, the physics (beetles chase their sticks, all bodies collide),
 * mites scare beetles that come too close, then a goal or the round clock decides the round.
 */
export const stepBeetles = (state: BeetleState, rng: Rng): BeetleState => {
  if (state.result !== null) return state;
  const nudged: BeetleState =
    state.tick === NUDGE_AT
      ? {
          ...state,
          ball: {
            ...state.ball,
            vx: state.ball.vx + state.nudge.x,
            vy: state.ball.vy + state.nudge.y,
          },
        }
      : state;
  const moved = stepTable(nudged, rng);
  const beetles: PerSeat<Beetle> = {
    p1: scare({ ...moved.beetles.p1, stun: Math.max(0, state.beetles.p1.stun - 1) }),
    p2: scare({ ...moved.beetles.p2, stun: Math.max(0, state.beetles.p2.stun - 1) }),
  };
  const tick = state.tick + 1;
  return { ...state, tick, ball: moved.ball, beetles, result: decide(moved.ball, tick) };
};

export const outcomeOf = (state: BeetleState): RoundOutcome | null =>
  state.result === null ? null : { winner: state.result };
