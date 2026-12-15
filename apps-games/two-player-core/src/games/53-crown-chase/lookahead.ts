import type { BotLevel, LevelTable } from "../../bot/types";
import { HOLD_SPEED, PICKUP_R, SPEED, TOUCH_R, YARD_H, YARD_W } from "./constants";
import { distance, moveRunner } from "./motion";
import type { CrownView, Mover, Obstacle, Vec } from "./types";

export type RivalModel = "still" | "drift" | "policy";

export interface LookLevel {
  /** Look-ahead segments, each `ticks` steps long. */
  readonly segments: number;
  readonly ticks: number;
  /** Does the look-ahead know about obstacles? */
  readonly obstacles: boolean;
  /** How the rival is expected to move: not at all, on at its velocity, or by a chase/flee policy. */
  readonly rival: RivalModel;
  /** Does the value count walls, corners and being caught? */
  readonly careful: boolean;
  /** Try three headings (straight, plus or minus 50 degrees) for every segment after the first. */
  readonly branching: boolean;
  /** Prefers a rival between it and the pursuer, and waits out the holder's immunity. */
  readonly tactical: boolean;
}

export const LOOK: LevelTable<LookLevel> = {
  1: {
    segments: 1,
    ticks: 15,
    obstacles: false,
    rival: "still",
    careful: false,
    branching: false,
    tactical: false,
  },
  2: {
    segments: 3,
    ticks: 12,
    obstacles: true,
    rival: "drift",
    careful: true,
    branching: false,
    tactical: false,
  },
  3: {
    segments: 3,
    ticks: 12,
    obstacles: true,
    rival: "policy",
    careful: true,
    branching: true,
    tactical: true,
  },
};

const BRANCH = (50 * Math.PI) / 180;
const NONE: readonly Obstacle[] = [];

const unit = (from: Vec, to: Vec): Vec => {
  const d = distance(from, to);
  return d < 1e-9 ? { x: 0, y: 0 } : { x: (to.x - from.x) / d, y: (to.y - from.y) / d };
};

const rotate = (v: Vec, angle: number): Vec => ({
  x: v.x * Math.cos(angle) - v.y * Math.sin(angle),
  y: v.x * Math.sin(angle) + v.y * Math.cos(angle),
});

interface Frame {
  readonly view: CrownView;
  readonly look: LookLevel;
  /** "ground" while the crown lies, "hold" when this seat has it, "chase" when the rival has it. */
  readonly role: "ground" | "hold" | "chase";
  readonly obstacles: readonly Obstacle[];
}

const rivalStick = (frame: Frame, me: Mover, rival: Mover): Vec => {
  const { look, view, role } = frame;
  if (look.rival === "drift") {
    const top = role === "chase" ? HOLD_SPEED : SPEED;
    return { x: rival.vx / top, y: rival.vy / top };
  }
  if (role === "ground") return unit(rival, view.crown);
  // the rival chases when I hold the crown and flees when it holds it
  return role === "hold" ? unit(rival, me) : unit(me, rival);
};

const moveRival = (frame: Frame, me: Mover, rival: Mover, ticks: number): Mover =>
  frame.look.rival === "still"
    ? rival
    : moveRunner(
        rival,
        rivalStick(frame, me, rival),
        frame.role === "chase",
        frame.obstacles,
        ticks,
      );

/** True when the straight line between two points passes through an obstacle. */
const blocked = (a: Vec, b: Vec, obstacles: readonly Obstacle[]): boolean =>
  obstacles.some((o) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t =
      len2 === 0 ? 0 : Math.min(1, Math.max(0, ((o.x - a.x) * dx + (o.y - a.y) * dy) / len2));
    return Math.hypot(a.x + dx * t - o.x, a.y + dy * t - o.y) < o.size * 1.2;
  });

const wallRoom = (m: Vec): number => Math.min(m.x, YARD_W - m.x, m.y, YARD_H - m.y);

const inCorner = (m: Vec): boolean =>
  Math.min(m.x, YARD_W - m.x) < 20 && Math.min(m.y, YARD_H - m.y) < 20;

/** What happened along one look-ahead path, besides where it ends. */
interface Trace {
  /** Steps until this seat is close enough to take the crown off the ground. */
  readonly reach: number;
  /** Steps until this seat touches an unprotected holder. */
  readonly caught: number;
  /** Steps until the rival touches this seat while it holds an unprotected crown. */
  readonly exposed: number;
}

const START_TRACE: Trace = {
  reach: Number.POSITIVE_INFINITY,
  caught: Number.POSITIVE_INFINITY,
  exposed: Number.POSITIVE_INFINITY,
};

/** Steps (from now) until the holder can be robbed: the protection of the one who has the crown. */
const protectedFor = (view: CrownView, role: Frame["role"]): number =>
  role === "chase" ? Math.max(view.immune.rival, view.lockout.you) : view.immune.you;

const record = (frame: Frame, trace: Trace, me: Mover, rival: Mover, elapsed: number): Trace => {
  const { view, role } = frame;
  if (role === "ground") {
    const near = distance(me, view.crown) < PICKUP_R - 1;
    return near && trace.reach > elapsed ? { ...trace, reach: elapsed } : trace;
  }
  const touch = distance(me, rival) < TOUCH_R - 1 && protectedFor(view, role) <= elapsed;
  if (!touch) return trace;
  return role === "chase" && trace.caught > elapsed
    ? { ...trace, caught: elapsed }
    : role === "hold" && trace.exposed > elapsed
      ? { ...trace, exposed: elapsed }
      : trace;
};

/** How good the end of a look-ahead is for this seat; larger is better. */
const endValue = (frame: Frame, me: Mover, rival: Mover, trace: Trace): number => {
  const { view, look, role } = frame;
  if (role === "ground") {
    return trace.reach < Number.POSITIVE_INFINITY
      ? 100 - trace.reach * 0.1
      : -distance(me, view.crown);
  }
  const gap = distance(me, rival);
  if (role === "chase") {
    if (trace.caught < Number.POSITIVE_INFINITY) return 100 - trace.caught * 0.1;
    const wait = protectedFor(view, role) - look.segments * look.ticks;
    return -Math.abs(gap - (look.tactical && wait > 0 ? 10 : 0));
  }
  let value = Math.min(gap, 60);
  if (look.careful) {
    value += 0.6 * Math.min(wallRoom(me), 25) - (inCorner(me) ? 20 : 0);
    if (trace.exposed < Number.POSITIVE_INFINITY) value -= 50;
  }
  if (look.tactical && blocked(me, rival, frame.obstacles)) value += 8;
  return value;
};

/** Best value over the headings after the first segment (one heading, or three when branching). */
const search = (
  frame: Frame,
  me: Mover,
  rival: Mover,
  heading: Vec,
  done: number,
  trace: Trace,
): number => {
  const { look } = frame;
  if (done === look.segments) return endValue(frame, me, rival, trace);
  const headings =
    look.branching && done === 1
      ? [heading, rotate(heading, BRANCH), rotate(heading, -BRANCH)]
      : [heading];
  let best = Number.NEGATIVE_INFINITY;
  for (const next of headings) {
    const me2 = moveRunner(me, next, frame.role === "hold", frame.obstacles, look.ticks);
    const rival2 = moveRival(frame, me2, rival, look.ticks);
    const seen = record(frame, trace, me2, rival2, (done + 1) * look.ticks);
    best = Math.max(best, search(frame, me2, rival2, next, done + 1, seen));
  }
  return best;
};

/** The value of heading `first` now (view frame, y down) and playing the best way on after it. */
export const valueOfHeading = (view: CrownView, first: Vec, level: BotLevel): number => {
  const look = LOOK[level];
  const role =
    view.crown.holder === null ? "ground" : view.crown.holder === "you" ? "hold" : "chase";
  const frame: Frame = { view, look, role, obstacles: look.obstacles ? view.obstacles : NONE };
  const me = moveRunner(view.me, first, role === "hold", frame.obstacles, look.ticks);
  const rival = moveRival(frame, me, view.rival, look.ticks);
  return search(frame, me, rival, first, 1, record(frame, START_TRACE, me, rival, look.ticks));
};
