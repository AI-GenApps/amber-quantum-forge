import type { Rng } from "@web-games/kit";
import {
  addCircle,
  addSegment,
  type Body,
  createWorld,
  stepWorld,
  type World,
} from "../../kits/physics";
import {
  BALL_MASS,
  BALL_R,
  DAMPING,
  DECEL,
  DISC_MASS,
  DISC_R,
  DT,
  GOAL_DEPTH,
  GOAL_LINE_LOW,
  GOAL_X0,
  GOAL_X1,
  KICKOFF_BALL,
  MAX_SPEED,
  NUDGE,
  PIECE_BOUNCE,
  PITCH_H,
  PITCH_W,
  REST_SPEED,
  SUBSTEPS,
  WALL_BOUNCE,
} from "./constants";
import type { Layout, Piece } from "./types";

/** Which goal the ball went into: `low` is seat 1's (bottom), `high` seat 2's (top). */
export type GoalSide = "low" | "high";

const G_WALL = 1;
const G_DISC = 2;
const G_BALL = 4;
const G_BACK = 8;

export interface Pitch {
  readonly world: World;
  readonly low: readonly Body[];
  readonly high: readonly Body[];
  readonly ball: Body;
}

const AT_REST = (piece: Piece): Piece => ({ x: piece.x, y: piece.y, vx: 0, vy: 0 });

/** Kick-off: three discs in a triangle round the centre and two near the own goal; the ball on the spot. */
const LOW_START: readonly Piece[] = [
  { x: 50, y: 112, vx: 0, vy: 0 },
  { x: 36, y: 121, vx: 0, vy: 0 },
  { x: 64, y: 121, vx: 0, vy: 0 },
  { x: 40, y: 166, vx: 0, vy: 0 },
  { x: 60, y: 140, vx: 0, vy: 0 },
];

export const kickoffLayout = (): Layout => ({
  low: LOW_START,
  high: LOW_START.map((p) => ({ x: PITCH_W - p.x, y: PITCH_H - p.y, vx: 0, vy: 0 })),
  ball: { ...KICKOFF_BALL, vx: 0, vy: 0 },
});

const addWalls = (world: World): void => {
  const wall = { label: "wall", restitution: WALL_BOUNCE, friction: 0, group: G_WALL };
  const seg = (ax: number, ay: number, bx: number, by: number, label = "wall") =>
    addSegment(world, ax, ay, bx, by, { ...wall, label });
  seg(0, 0, 0, PITCH_H);
  seg(PITCH_W, 0, PITCH_W, PITCH_H);
  for (const y of [0, PITCH_H]) {
    seg(0, y, GOAL_X0, y);
    seg(GOAL_X1, y, PITCH_W, y);
    const deep = y === 0 ? -GOAL_DEPTH : PITCH_H + GOAL_DEPTH;
    seg(GOAL_X0, y, GOAL_X0, deep, "post");
    seg(GOAL_X1, y, GOAL_X1, deep, "post");
    // The net's back wall stops discs only: a ball that gets this far is already a goal.
    addSegment(world, GOAL_X0, deep, GOAL_X1, deep, {
      ...wall,
      label: "net",
      group: G_BACK,
      mask: G_DISC,
    });
  }
};

const addPiece = (world: World, piece: Piece, disc: boolean, label: string): Body =>
  addCircle(world, "dynamic", disc ? DISC_R : BALL_R, {
    ...piece,
    label,
    mass: disc ? DISC_MASS : BALL_MASS,
    restitution: PIECE_BOUNCE,
    friction: 0,
    damping: DAMPING,
    group: disc ? G_DISC : G_BALL,
  });

/** The world is built from plain data each time it is needed, so the game state stays plain data. */
export const buildPitch = (layout: Layout, rng: Rng): Pitch => {
  const world = createWorld({ seed: 0, rng, substeps: SUBSTEPS, maxSpeed: MAX_SPEED });
  addWalls(world);
  const low = layout.low.map((p, i) => addPiece(world, p, true, `low-${i}`));
  const high = layout.high.map((p, i) => addPiece(world, p, true, `high-${i}`));
  return { world, low, high, ball: addPiece(world, layout.ball, false, "ball") };
};

const bodies = (pitch: Pitch): Body[] => [...pitch.low, ...pitch.high, pitch.ball];

const readBody = (body: Body): Piece => ({ x: body.x, y: body.y, vx: body.vx, vy: body.vy });

export const readLayout = (pitch: Pitch): Layout => ({
  low: pitch.low.map(readBody),
  high: pitch.high.map(readBody),
  ball: readBody(pitch.ball),
});

export const speedOf = (piece: Piece): number => Math.hypot(piece.vx, piece.vy);

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/** Keeps a piece on the pitch (and inside the net pocket) if a squeeze pushed it out. */
const contain = (body: Body, r: number): void => {
  const inMouth = body.x > GOAL_X0 && body.x < GOAL_X1;
  const reach = inMouth ? GOAL_DEPTH : 0;
  const x = clamp(body.x, r, PITCH_W - r);
  const y = clamp(body.y, r - reach, PITCH_H + reach - r);
  if (x !== body.x) body.vx = 0;
  if (y !== body.y) body.vy = 0;
  body.x = x;
  body.y = y;
};

/** The constant deceleration of a sliding piece, and the stop below the rest speed. */
const slow = (body: Body): void => {
  const speed = Math.hypot(body.vx, body.vy);
  if (speed === 0) return;
  const next = speed - DECEL * DT;
  const scale = next < REST_SPEED ? 0 : next / speed;
  body.vx *= scale;
  body.vy *= scale;
};

export const goalOf = (ball: Piece): GoalSide | null => {
  if (ball.x < GOAL_X0 || ball.x > GOAL_X1) return null;
  if (ball.y - BALL_R >= GOAL_LINE_LOW) return "low";
  if (ball.y + BALL_R <= 0) return "high";
  return null;
};

/** One fixed step of the pitch. Returns the goal the ball went into, if it did. */
export const stepPitch = (pitch: Pitch): GoalSide | null => {
  for (const body of bodies(pitch)) slow(body);
  stepWorld(pitch.world);
  for (const body of pitch.low) contain(body, DISC_R);
  for (const body of pitch.high) contain(body, DISC_R);
  contain(pitch.ball, BALL_R);
  for (const body of bodies(pitch)) {
    if (Math.hypot(body.vx, body.vy) < REST_SPEED) {
      body.vx = 0;
      body.vy = 0;
    }
  }
  return goalOf(readBody(pitch.ball));
};

export const isMoving = (layout: Layout): boolean =>
  [...layout.low, ...layout.high, layout.ball].some((p) => p.vx !== 0 || p.vy !== 0);

/** Whether any piece still moves faster than `above` units per second. */
const anyMoving = (pitch: Pitch, above: number): boolean =>
  bodies(pitch).some((b) => Math.hypot(b.vx, b.vy) > above);

/** Stops every piece and nudges discs that rest inside a goal back out onto the pitch. */
export const settle = (layout: Layout): Layout => {
  const out = (piece: Piece): Piece => {
    const rest = AT_REST(piece);
    const inMouth = piece.x > GOAL_X0 && piece.x < GOAL_X1;
    if (inMouth && piece.y > GOAL_LINE_LOW) return { ...rest, y: GOAL_LINE_LOW - NUDGE };
    if (inMouth && piece.y < 0) return { ...rest, y: NUDGE };
    return rest;
  };
  return { low: layout.low.map(out), high: layout.high.map(out), ball: AT_REST(layout.ball) };
};

/** `layout` with one disc given a launch velocity (world frame). */
export const withLaunch = (
  layout: Layout,
  side: "low" | "high",
  disc: number,
  vx: number,
  vy: number,
): Layout => ({
  ...layout,
  [side]: layout[side].map((p, i) => (i === disc ? { ...p, vx, vy } : p)),
});

export interface Settled {
  readonly layout: Layout;
  readonly goal: GoalSide | null;
  /** Steps run. */
  readonly ticks: number;
}

/**
 * Plays a flick out on one world until everything rests, a goal falls or `maxTicks` run out. The
 * core steps the same physics one step at a time; bots use this to try a flick before taking it.
 */
export const simulate = (
  layout: Layout,
  maxTicks: number,
  rng: Rng,
  /** Stops early once every piece is slower than this (default: only when all are at rest). */
  coast = 0,
): Settled => {
  const pitch = buildPitch(layout, rng);
  let goal: GoalSide | null = null;
  let ticks = 0;
  while (ticks < maxTicks && goal === null) {
    goal = stepPitch(pitch);
    ticks += 1;
    if (goal === null && !anyMoving(pitch, coast)) break;
  }
  return { layout: settle(readLayout(pitch)), goal, ticks };
};
