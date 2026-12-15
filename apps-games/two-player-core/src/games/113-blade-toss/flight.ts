import type { Point } from "../../input/geometry";
import { sweepCircle } from "../../kits/physics";
import { otherSeat, type Seat } from "../../match/seats";
import {
  BLADE_LENGTH,
  BULL_POINTS,
  BULL_RADIUS,
  DROP_DRAG,
  FLOOR_RELOAD,
  GUARD_HALF,
  HAND_MAX,
  HAND_MIN,
  HAND_SPEED,
  LENGTH,
  PARRY_RELOAD,
  PARRY_RESTITUTION,
  RING_POINTS,
  TARGET_POINTS,
  TARGET_RADIUS,
  TARGET_RELOAD,
  TARGETS,
  TIME_LIMIT,
  WIDTH,
} from "./constants";
import { nearestOnLine, offsetFromLine, segmentsCross } from "./geometry";
import { guardY, IN_HAND, leader } from "./rules";
import type { Blade, BladeEvent, BladeState } from "./types";

const DT = 1 / 60;

/** The blade's tail: 12 units behind the tip along its direction. */
export const tailOf = (blade: Blade): Point => ({
  x: blade.x - blade.dx * BLADE_LENGTH,
  y: blade.y - blade.dy * BLADE_LENGTH,
});

/** The seat's guard segment while its blade is in hand, in the world frame. */
export const guardOf = (state: BladeState, seat: Seat): readonly [Point, Point] | null => {
  if (state.blades[seat].mode !== "hand") return null;
  const x = state.hands[seat].x;
  const y = guardY(seat);
  return [
    { x: x - GUARD_HALF, y },
    { x: x + GUARD_HALF, y },
  ];
};

/** What a flying blade did this step, or null when it flew on. */
interface Landing {
  readonly blade: Blade;
  readonly event: BladeEvent;
}

const parried = (blade: Blade, tip: Point, seat: Seat): Landing => ({
  blade: {
    ...blade,
    mode: "dropped",
    x: tip.x,
    y: tip.y,
    vx: blade.vx * PARRY_RESTITUTION,
    vy: -blade.vy * PARRY_RESTITUTION,
    timer: PARRY_RELOAD,
  },
  event: { type: "parry", seat },
});

const hitTarget = (blade: Blade, centre: Point, seat: Seat): Landing => {
  const bull = offsetFromLine(blade, blade.dx, blade.dy, centre) <= BULL_RADIUS;
  const stuck = nearestOnLine(blade, blade.dx, blade.dy, centre);
  return {
    blade: { ...blade, mode: "stuck", x: stuck.x, y: stuck.y, vx: 0, vy: 0, timer: TARGET_RELOAD },
    event: { type: "hit", seat, points: bull ? BULL_POINTS : RING_POINTS },
  };
};

const onFloor = (blade: Blade, tip: Point, seat: Seat): Landing => ({
  blade: {
    ...blade,
    mode: "stuck",
    x: Math.min(WIDTH, Math.max(0, tip.x)),
    y: Math.min(LENGTH, Math.max(0, tip.y)),
    vx: 0,
    vy: 0,
    timer: FLOOR_RELOAD,
  },
  event: { type: "floor", seat },
});

/**
 * Moves one flying blade a step and says where it ended: the rival's guard stops it, a rival
 * target takes it, the edge of the field holds it, or it flies on (null).
 */
const fly = (
  state: BladeState,
  seat: Seat,
): Landing | { readonly blade: Blade; readonly event: null } => {
  const blade = state.blades[seat];
  const from = { x: blade.x, y: blade.y };
  const tip = { x: blade.x + blade.vx * DT, y: blade.y + blade.vy * DT };
  const moved: Blade = { ...blade, x: tip.x, y: tip.y };
  const guard = guardOf(state, otherSeat(seat));
  if (guard !== null) {
    const tail = tailOf(moved);
    if (
      segmentsCross(from, tip, guard[0], guard[1]) ||
      segmentsCross(tail, tip, guard[0], guard[1])
    ) {
      return parried(moved, tip, seat);
    }
  }
  for (const centre of TARGETS[otherSeat(seat)]) {
    const entry = sweepCircle(
      from.x,
      from.y,
      tip.x - from.x,
      tip.y - from.y,
      centre.x,
      centre.y,
      TARGET_RADIUS,
    );
    if (entry !== null) return hitTarget(blade, centre, seat);
  }
  if (tip.x < 0 || tip.x > WIDTH || tip.y < 0 || tip.y > LENGTH) return onFloor(moved, tip, seat);
  return { blade: moved, event: null };
};

/** A stuck or dropped blade counts down, and a dropped one drifts to a stop. */
const rest = (blade: Blade): Blade => {
  const timer = blade.timer - 1;
  if (timer <= 0) return IN_HAND;
  if (blade.mode === "stuck") return { ...blade, timer };
  return {
    ...blade,
    timer,
    x: Math.min(WIDTH, Math.max(0, blade.x + blade.vx * DT)),
    y: Math.min(LENGTH, Math.max(0, blade.y + blade.vy * DT)),
    vx: blade.vx * DROP_DRAG,
    vy: blade.vy * DROP_DRAG,
  };
};

const followHand = (x: number, want: number): number => {
  const reach = HAND_SPEED * DT;
  return Math.min(HAND_MAX, Math.max(HAND_MIN, x + Math.max(-reach, Math.min(reach, want - x))));
};

/** Two blades in flight that cross each other drop to the floor and reload. */
const clash = (blades: BladeState["blades"]): boolean => {
  if (blades.p1.mode !== "flight" || blades.p2.mode !== "flight") return false;
  const a = tailOf(blades.p1);
  const b = tailOf(blades.p2);
  return segmentsCross(a, blades.p1, b, blades.p2);
};

const dropped = (blade: Blade): Blade => ({
  ...blade,
  mode: "dropped",
  vx: 0,
  vy: 0,
  timer: FLOOR_RELOAD,
});

export const stepBlades = (state: BladeState): BladeState => {
  if (state.winner !== null || state.draw) return state;
  const tick = state.tick + 1;
  const hands = {
    p1: { ...state.hands.p1, x: followHand(state.hands.p1.x, state.hands.p1.want) },
    p2: { ...state.hands.p2, x: followHand(state.hands.p2.x, state.hands.p2.want) },
  };
  const events: BladeEvent[] = [];
  const points = { ...state.points };
  const blades = { ...state.blades };
  const before: BladeState = { ...state, hands };
  for (const seat of ["p1", "p2"] as const) {
    const blade = state.blades[seat];
    if (blade.mode === "flight") {
      const landing = fly(before, seat);
      blades[seat] = landing.blade;
      if (landing.event !== null) {
        events.push(landing.event);
        points[seat] += landing.event.points ?? 0;
      }
    } else if (blade.mode !== "hand") {
      blades[seat] = rest(blade);
    }
  }
  if (clash(blades)) {
    blades.p1 = dropped(blades.p1);
    blades.p2 = dropped(blades.p2);
    events.push({ type: "clash", seat: "p1" }, { type: "clash", seat: "p2" });
  }
  const next: BladeState = { ...state, tick, hands, blades, points, events };
  if (points.p1 >= TARGET_POINTS || points.p2 >= TARGET_POINTS) {
    const result = leader(next);
    return result === "draw" ? { ...next, draw: true } : { ...next, winner: result };
  }
  if (tick >= TIME_LIMIT) {
    const result = leader(next);
    return result === "draw" ? { ...next, draw: true } : { ...next, winner: result };
  }
  return next;
};
