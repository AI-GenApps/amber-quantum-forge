import type { Rng } from "@web-games/kit";
import { BALL_R, DECEL, MAX_SPEED, POCKETS, PULL_MAX, TABLE_H, TABLE_W } from "./constants";
import { freshShot } from "./setup";
import { foldEvents, legalFirstIds } from "./shot";
import { allAtRest, isFreeSpot, type SimOptions, stepBalls } from "./table";
import type { Ball, PoolAction, PoolView, ShotLog } from "./types";

/** A shot in the bot's own frame: a unit launch direction and a power from 0 to 1. */
export interface Candidate {
  readonly ux: number;
  readonly uy: number;
  readonly power: number;
  /** A cheap geometric rating, larger is better; it orders candidates before any is played out. */
  readonly rank: number;
}

/** The bot tries shots on a copy with a coarser step than the core's own 1/60. */
export const SIM: SimOptions = { dt: 1 / 20, substeps: 2 };
const SIM_STEPS = 200;
const MIN_POWER = 0.25;
/** Cut angles beyond this (radians) cannot send the target on. */
const MAX_CUT = (78 * Math.PI) / 180;

export const ballsOf = (view: PoolView): Ball[] =>
  view.balls.map((b) => ({ id: b.id, x: b.x, y: b.y, vx: 0, vy: 0, potted: b.potted }));

const unit = (x: number, y: number): { ux: number; uy: number; length: number } => {
  const length = Math.hypot(x, y);
  return length === 0 ? { ux: 0, uy: -1, length } : { ux: x / length, uy: y / length, length };
};

/** Distance from point (px, py) to the segment (ax, ay)-(bx, by). */
const gap = (px: number, py: number, ax: number, ay: number, bx: number, by: number): number => {
  const ex = bx - ax;
  const ey = by - ay;
  const len2 = ex * ex + ey * ey;
  const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, ((px - ax) * ex + (py - ay) * ey) / len2));
  return Math.hypot(ax + ex * t - px, ay + ey * t - py);
};

/** No ball except those named is within a ball width of the path (a, b). */
const clear = (
  balls: readonly Ball[],
  ax: number,
  ay: number,
  bx: number,
  by: number,
  skip: readonly number[],
): boolean =>
  balls.every(
    (o) => o.potted || skip.includes(o.id) || gap(o.x, o.y, ax, ay, bx, by) >= 2 * BALL_R - 0.3,
  );

/** The power that carries the cue ball (speed `needed` at contact) over `travel` units from rest. */
const powerFor = (contactSpeed: number, travel: number): number =>
  Math.min(1, Math.sqrt(contactSpeed * contactSpeed + 2 * DECEL * travel) / MAX_SPEED);

const OFFSETS = [0, 0.012, -0.012, 0.026, -0.026] as const;

/** Pot shots: the cue ball to a ghost point behind a target, the target on to a pocket. */
export const potCandidates = (
  balls: readonly Ball[],
  targets: readonly number[],
  margins: readonly number[],
): Candidate[] => {
  const cue = balls.find((b) => b.id === 0);
  if (!cue || cue.potted) return [];
  const out: Candidate[] = [];
  for (const id of targets) {
    const t = balls.find((b) => b.id === id);
    if (!t || t.potted) continue;
    for (const pocket of POCKETS) {
      const toPocket = unit(pocket.x - t.x, pocket.y - t.y);
      const gx = t.x - toPocket.ux * 2 * BALL_R;
      const gy = t.y - toPocket.uy * 2 * BALL_R;
      if (gx < BALL_R || gx > TABLE_W - BALL_R || gy < BALL_R || gy > TABLE_H - BALL_R) continue;
      const aim = unit(gx - cue.x, gy - cue.y);
      const cos = aim.ux * toPocket.ux + aim.uy * toPocket.uy;
      if (aim.length < 0.5 || Math.acos(Math.min(1, cos)) > MAX_CUT) continue;
      if (!clear(balls, cue.x, cue.y, gx, gy, [0, id])) continue;
      if (!clear(balls, t.x, t.y, pocket.x, pocket.y, [0, id])) continue;
      const rank = cos / (1 + (aim.length + toPocket.length) / 120) + 1;
      for (const margin of margins) {
        const targetSpeed = Math.sqrt(2 * DECEL * toPocket.length) * margin + 14;
        const contact = targetSpeed / (0.975 * Math.max(cos, 0.2));
        const power = Math.max(MIN_POWER, powerFor(contact, aim.length));
        for (const off of OFFSETS) {
          const c = Math.cos(off);
          const s = Math.sin(off);
          out.push({
            ux: aim.ux * c - aim.uy * s,
            uy: aim.ux * s + aim.uy * c,
            power,
            rank: rank - Math.abs(off) * 2,
          });
        }
      }
    }
  }
  return out;
};

/** Plain contact shots at each legal ball (a safe or filler shot) and one-cushion banks onto it. */
export const contactCandidates = (
  balls: readonly Ball[],
  targets: readonly number[],
  banks: boolean,
): Candidate[] => {
  const cue = balls.find((b) => b.id === 0);
  if (!cue) return [];
  const out: Candidate[] = [];
  const mirrors = (x: number, y: number): [number, number][] => [
    [2 * BALL_R - x, y],
    [2 * (TABLE_W - BALL_R) - x, y],
    [x, 2 * BALL_R - y],
    [x, 2 * (TABLE_H - BALL_R) - y],
  ];
  for (const id of targets) {
    const t = balls.find((b) => b.id === id);
    if (!t || t.potted) continue;
    const aim = unit(t.x - cue.x, t.y - cue.y);
    const direct = clear(balls, cue.x, cue.y, t.x, t.y, [0, id]);
    for (const off of [0, 0.1, -0.1, 0.2, -0.2]) {
      const c = Math.cos(off);
      const s = Math.sin(off);
      for (const power of [0.3, 0.5, 0.75]) {
        out.push({
          ux: aim.ux * c - aim.uy * s,
          uy: aim.ux * s + aim.uy * c,
          power,
          rank: (direct ? 0.6 : 0.1) - Math.abs(off),
        });
      }
    }
    if (!banks) continue;
    for (const [mx, my] of mirrors(t.x, t.y)) {
      const m = unit(mx - cue.x, my - cue.y);
      for (const power of [0.5, 0.8]) out.push({ ux: m.ux, uy: m.uy, power, rank: 0.3 });
    }
  }
  return out;
};

/** The pull action that sends a candidate: the pull is opposite to the launch. */
export const actionFor = (c: Pick<Candidate, "ux" | "uy" | "power">): PoolAction => ({
  type: "aim",
  dx: -c.ux * c.power * PULL_MAX,
  dy: -c.uy * c.power * PULL_MAX,
});

/** What a shot did on a copy of the table: where the balls lie and the shot log. */
export interface PlayedOut {
  readonly balls: readonly Ball[];
  readonly shot: ShotLog;
}

export const playOut = (
  balls: readonly Ball[],
  c: Pick<Candidate, "ux" | "uy" | "power">,
  seatBefore: number,
  rng: Rng,
): PlayedOut => {
  let current: Ball[] = balls.map((b) =>
    b.id === 0 ? { ...b, vx: c.ux * c.power * MAX_SPEED, vy: c.uy * c.power * MAX_SPEED } : b,
  );
  let shot = freshShot(seatBefore);
  for (let i = 0; i < SIM_STEPS; i += 1) {
    const moved = stepBalls(current, rng, SIM);
    current = moved.balls;
    shot = foldEvents(shot, moved.events);
    if (allAtRest(current)) break;
  }
  return { balls: current, shot };
};

/** Whether `seat` has a pot on from the cue ball where it lies. */
export const hasPot = (balls: readonly Ball[], seat: "p1" | "p2"): boolean =>
  potCandidates(balls, legalFirstIds(balls, seat), [1.1]).length > 0;

/** A rating of a spot for the cue ball in hand: the best pot shot it would have. */
export const spotValue = (
  balls: readonly Ball[],
  seat: "p1" | "p2",
  x: number,
  y: number,
): number => {
  const moved = balls.map((b) => (b.id === 0 ? { ...b, x, y, potted: false } : b));
  const shots = potCandidates(moved, legalFirstIds(moved, seat), [1.1]);
  return shots.reduce((best, c) => Math.max(best, c.rank), 0);
};

/** A grid of free spots over the table, for choosing where to put the cue ball. */
export const gridSpots = (balls: readonly Ball[]): { x: number; y: number }[] => {
  const out: { x: number; y: number }[] = [];
  for (let gx = 10; gx <= 90; gx += 10) {
    for (let gy = 12; gy <= 180; gy += 12) {
      if (isFreeSpot(balls, gx, gy)) out.push({ x: gx, y: gy });
    }
  }
  return out;
};
