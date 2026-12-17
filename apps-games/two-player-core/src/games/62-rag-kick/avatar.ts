import {
  AVATAR_GRAVITY,
  BALL_R,
  BODY_H,
  EDGE,
  FIELD_W,
  HEAD_LEAN,
  HEAD_R,
  HEAD_SPEED,
  HIP_H,
  HOP_TICKS,
  HOP_VX,
  HOP_VY,
  KICK_SPEED,
  LEG_LEN,
  LEG_R,
  PART_COOLDOWN,
  PUSH_SPEED,
  RECOVER_TICKS,
  SHOULDER_R,
  SWING_DEG,
  SWING_TICKS,
} from "./constants";
import type { Avatar, Mover, PartName } from "./types";

export type Facing = 1 | -1;

export const standing = (x: number): Avatar => ({
  x,
  h: 0,
  vh: 0,
  hop: null,
  wdir: 0,
  recover: 0,
  cool: { leg: 0, body: 0, head: 0 },
});

export const canHop = (a: Avatar): boolean => a.hop === null && a.recover === 0;

/** A hop toward `dir` (1 toward the rival's end) for an avatar that faces `facing` in the world. */
export const startHop = (a: Avatar, dir: 1 | -1, facing: Facing): Avatar => ({
  ...a,
  hop: 0,
  wdir: dir * facing,
});

const clampX = (x: number): number => Math.min(FIELD_W - EDGE, Math.max(EDGE, x));
const cooled = (c: Avatar["cool"]): Avatar["cool"] => ({
  leg: Math.max(0, c.leg - 1),
  body: Math.max(0, c.body - 1),
  head: Math.max(0, c.head - 1),
});

/** One step: the hop arc and the sideways travel, the landing recovery, the part cool-downs. */
export const stepAvatar = (a: Avatar): Avatar => {
  const cool = cooled(a.cool);
  if (a.hop === null) return { ...a, cool, recover: Math.max(0, a.recover - 1) };
  const hop = a.hop + 1;
  const x = clampX(a.x + (a.wdir * HOP_VX) / 60);
  if (hop >= HOP_TICKS) {
    return { ...a, x, cool, h: 0, vh: 0, hop: null, wdir: 0, recover: RECOVER_TICKS };
  }
  const t = hop / 60;
  const h = Math.max(0, HOP_VY * t - 0.5 * AVATAR_GRAVITY * t * t);
  return { ...a, x, cool, h, vh: HOP_VY - AVATAR_GRAVITY * t, hop };
};

/** Whether the leg is mid-swing (a kick) rather than hanging (a knee). */
export const isSwinging = (a: Avatar): boolean =>
  a.hop !== null && a.hop >= 1 && a.hop <= SWING_TICKS;

/** The leg's angle from hanging straight down, in degrees: out to 110 over the swing, then back down. */
export const legAngle = (a: Avatar): number => {
  if (a.hop === null) return 0;
  if (a.hop <= SWING_TICKS) return (SWING_DEG * a.hop) / SWING_TICKS;
  return (SWING_DEG * (HOP_TICKS - a.hop)) / (HOP_TICKS - SWING_TICKS);
};

export interface Parts {
  readonly hip: { x: number; y: number };
  readonly foot: { x: number; y: number };
  readonly body: { x: number; y: number; r: number };
  readonly head: { x: number; y: number; r: number };
}

/** Where the parts are. The leg swings toward `facing`; at 0 degrees the foot hangs at the ground. */
export const partsOf = (a: Avatar, facing: Facing): Parts => {
  const angle = (legAngle(a) * Math.PI) / 180;
  const hip = { x: a.x, y: a.h + HIP_H };
  return {
    hip,
    foot: { x: hip.x + facing * Math.sin(angle) * LEG_LEN, y: hip.y - Math.cos(angle) * LEG_LEN },
    body: { x: a.x, y: a.h + BODY_H - SHOULDER_R, r: SHOULDER_R },
    head: { x: a.x, y: a.h + BODY_H + HEAD_R, r: HEAD_R },
  };
};

export interface Hit {
  readonly part: PartName;
  /** True for the leg while it swings (a kick), false for a knee push. */
  readonly kick: boolean;
  /** Unit normal from the part to the ball, and the distance at which they just touch. */
  readonly nx: number;
  readonly ny: number;
  readonly cx: number;
  readonly cy: number;
  readonly reach: number;
}

const toward = (cx: number, cy: number, ball: Mover): { nx: number; ny: number; d: number } => {
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const d = Math.hypot(dx, dy);
  return d < 1e-9 ? { nx: 0, ny: 1, d } : { nx: dx / d, ny: dy / d, d };
};

const onSegment = (ax: number, ay: number, bx: number, by: number, ball: Mover) => {
  const ex = bx - ax;
  const ey = by - ay;
  const len2 = ex * ex + ey * ey;
  const t =
    len2 === 0 ? 0 : Math.min(1, Math.max(0, ((ball.x - ax) * ex + (ball.y - ay) * ey) / len2));
  return toward(ax + ex * t, ay + ey * t, ball);
};

/** The part, if any, the ball overlaps and that is ready to hit (head, then leg, then body). */
export const contactOf = (a: Avatar, facing: Facing, ball: Mover): Hit | null => {
  const p = partsOf(a, facing);
  if (a.cool.head === 0) {
    const t = toward(p.head.x, p.head.y, ball);
    if (t.d < p.head.r + BALL_R) {
      return {
        part: "head",
        kick: false,
        nx: t.nx,
        ny: t.ny,
        cx: p.head.x,
        cy: p.head.y,
        reach: p.head.r + BALL_R,
      };
    }
  }
  if (a.cool.leg === 0) {
    const t = onSegment(p.hip.x, p.hip.y, p.foot.x, p.foot.y, ball);
    if (t.d < LEG_R + BALL_R) {
      const cx = ball.x - t.nx * t.d;
      const cy = ball.y - t.ny * t.d;
      return {
        part: "leg",
        kick: isSwinging(a),
        nx: t.nx,
        ny: t.ny,
        cx,
        cy,
        reach: LEG_R + BALL_R,
      };
    }
  }
  if (a.cool.body === 0) {
    const t = toward(p.body.x, p.body.y, ball);
    if (t.d < p.body.r + BALL_R) {
      return {
        part: "body",
        kick: false,
        nx: t.nx,
        ny: t.ny,
        cx: p.body.x,
        cy: p.body.y,
        reach: p.body.r + BALL_R,
      };
    }
  }
  return null;
};

/** The avatar's own velocity, which a hit adds to the ball. */
const motion = (a: Avatar): { vx: number; vy: number } =>
  a.hop === null ? { vx: 0, vy: 0 } : { vx: a.wdir * HOP_VX, vy: a.vh };

/**
 * The ball after a hit: pushed clear of the part and given the part's speed plus the avatar's own.
 * The leg drives it along the swing (forward when it starts, up as it rises), the head pops it up
 * and forward, a knee or the body pushes it straight away.
 */
export const hitBall = (a: Avatar, facing: Facing, hit: Hit): Mover => {
  const own = motion(a);
  let vx = hit.nx * PUSH_SPEED;
  let vy = hit.ny * PUSH_SPEED;
  if (hit.part === "head") {
    vx = facing * HEAD_LEAN * HEAD_SPEED;
    vy = Math.sqrt(1 - HEAD_LEAN * HEAD_LEAN) * HEAD_SPEED;
  } else if (hit.kick) {
    const angle = (legAngle(a) * Math.PI) / 180;
    vx = facing * Math.cos(angle) * KICK_SPEED;
    vy = Math.sin(angle) * KICK_SPEED;
  }
  return {
    x: hit.cx + hit.nx * hit.reach,
    y: Math.max(BALL_R, hit.cy + hit.ny * hit.reach),
    vx: vx + own.vx,
    vy: vy + own.vy,
  };
};

/** The cool-down a hit starts: the leg and knee share one, the body and head have their own. */
export const cooledAfter = (a: Avatar, hit: Hit): Avatar => ({
  ...a,
  cool: { ...a.cool, [hit.part]: PART_COOLDOWN },
});
