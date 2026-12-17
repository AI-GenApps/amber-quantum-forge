import type { Point } from "../../input/geometry";
import { clamp, degToRad } from "../../kits/aim/aim";
import type { Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import {
  GUARD_REACH,
  HAND_INSET,
  HAND_MAX,
  HAND_MIN,
  LENGTH,
  THROW_BASE,
  THROW_CAP,
  THROW_GAIN,
  THROW_MAX_ANGLE_DEG,
  THROW_MIN_SWIPE,
  WIDTH,
} from "./constants";
import { handX, turnVector } from "./geometry";
import type { Blade, BladeAction, BladeState } from "./types";

/** The y of a seat's hand line in the world frame. */
export const handY = (seat: Seat): number => (seat === "p1" ? LENGTH - HAND_INSET : HAND_INSET);

/** The y of a seat's guard: 14 units in front of the hand toward the rival. */
export const guardY = (seat: Seat): number =>
  seat === "p1" ? handY(seat) - GUARD_REACH : handY(seat) + GUARD_REACH;

export const IN_HAND: Blade = { mode: "hand", x: 0, y: 0, dx: 0, dy: 0, vx: 0, vy: 0, timer: 0 };

export const initBlades = (): BladeState => ({
  tick: 0,
  hands: { p1: { x: WIDTH / 2, want: WIDTH / 2 }, p2: { x: WIDTH / 2, want: WIDTH / 2 } },
  blades: { p1: IN_HAND, p2: IN_HAND },
  points: { p1: 0, p2: 0 },
  throws: { p1: 0, p2: 0 },
  events: [],
  winner: null,
  draw: false,
});

const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

export const isLegal = (state: BladeState, seat: Seat, action: BladeAction): boolean => {
  if (state.winner !== null || state.draw) return false;
  if (action?.seat !== undefined && action.seat !== seat) return false;
  if (action?.type === "move") return finite(action.x);
  if (action?.type !== "throw") return false;
  if (state.blades[seat].mode !== "hand") return false;
  if (!finite(action.dx) || !finite(action.dy) || !finite(action.speed)) return false;
  return (action.dx !== 0 || action.dy !== 0) && action.speed >= THROW_MIN_SWIPE;
};

/** The throw speed in units per second for a swipe speed in points per second. */
export const throwSpeed = (swipe: number): number =>
  Math.min(THROW_CAP, THROW_BASE + THROW_GAIN * swipe);

/**
 * The world direction of a throw: the swipe direction in the seat's own frame, turned to no more
 * than 60 degrees from straight ahead (a swipe backward or sideways is turned that far).
 */
export const throwDirection = (seat: Seat, dx: number, dy: number): Point => {
  const limit = degToRad(THROW_MAX_ANGLE_DEG);
  const angle = clamp(Math.atan2(dx, -dy), -limit, limit);
  return turnVector(seat, { x: Math.sin(angle), y: -Math.cos(angle) });
};

const throwBlade = (
  state: BladeState,
  seat: Seat,
  dx: number,
  dy: number,
  swipe: number,
): Blade => {
  const dir = throwDirection(seat, dx, dy);
  const speed = throwSpeed(swipe);
  return {
    mode: "flight",
    x: state.hands[seat].x + dir.x * GUARD_REACH,
    y: handY(seat) + dir.y * GUARD_REACH,
    dx: dir.x,
    dy: dir.y,
    vx: dir.x * speed,
    vy: dir.y * speed,
    timer: 0,
  };
};

export const apply = (state: BladeState, seat: Seat, action: BladeAction): BladeState => {
  if (!isLegal(state, seat, action)) throw new Error("blade toss: that input is not legal now");
  if (action.type === "move") {
    const want = clamp(handX(seat, action.x), HAND_MIN, HAND_MAX);
    return { ...state, hands: { ...state.hands, [seat]: { ...state.hands[seat], want } } };
  }
  return {
    ...state,
    blades: {
      ...state.blades,
      [seat]: throwBlade(state, seat, action.dx, action.dy, action.speed),
    },
    throws: { ...state.throws, [seat]: state.throws[seat] + 1 },
    events: [...state.events, { type: "throw", seat }],
  };
};

/** The seat with more points wins; equal points are a draw. */
export const leader = (state: BladeState): Seat | "draw" => {
  const { p1, p2 } = state.points;
  if (p1 === p2) return "draw";
  return p1 > p2 ? "p1" : "p2";
};

export const outcome = (state: BladeState): RoundOutcome | null => {
  if (state.winner !== null) return { winner: state.winner };
  return state.draw ? { winner: "draw" } : null;
};
