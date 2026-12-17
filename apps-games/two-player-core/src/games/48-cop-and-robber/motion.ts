import { type Body, contactBetween } from "../../kits/physics";
import { PLANT_R, PLANTS, ROOM_H, ROOM_W } from "./constants";
import type { Vec } from "./types";

const circleBody = (x: number, y: number, r: number): Body => ({
  id: 0,
  label: "",
  type: "static",
  shape: { type: "circle", r },
  x,
  y,
  vx: 0,
  vy: 0,
  invMass: 0,
  restitution: 0,
  friction: 0,
  damping: 0,
  sensor: false,
  group: 1,
  mask: 1,
});

const plantBodies: readonly Body[] = PLANTS.map((p) => circleBody(p.x, p.y, PLANT_R));

export const distance = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Pushes an actor of radius `r` out of the plants and back inside the walls. */
export const resolveActor = (at: Vec, r: number): Vec => {
  let { x, y } = at;
  const scratch = circleBody(x, y, r);
  for (let pass = 0; pass < 2; pass += 1) {
    for (const plant of plantBodies) {
      scratch.x = x;
      scratch.y = y;
      const contact = contactBetween(scratch, plant);
      if (contact === null) continue;
      x -= contact.nx * contact.depth;
      y -= contact.ny * contact.depth;
    }
  }
  return {
    x: Math.min(ROOM_W - r, Math.max(r, x)),
    y: Math.min(ROOM_H - r, Math.max(r, y)),
  };
};

/** Moves an actor for `ticks` steps along `dir` (a vector of length 0 to 1) at `speed` units per second. */
export const moveActor = (at: Vec, dir: Vec, speed: number, r: number, ticks = 1): Vec =>
  resolveActor(
    { x: at.x + (dir.x * speed * ticks) / 60, y: at.y + (dir.y * speed * ticks) / 60 },
    r,
  );

/** The same point after half a turn of the room. */
export const turnPoint = (p: Vec): Vec => ({ x: ROOM_W - p.x, y: ROOM_H - p.y });

const TAU = 2 * Math.PI;

/** An angle folded into -PI to PI. */
export const foldAngle = (angle: number): number => {
  const a = angle % TAU;
  if (a > Math.PI) return a - TAU;
  return a < -Math.PI ? a + TAU : a;
};

/** Turns `from` toward `to` by at most `step` radians. */
export const turnToward = (from: number, to: number, step: number): number => {
  const gap = foldAngle(to - from);
  return Math.abs(gap) <= step ? to : from + Math.sign(gap) * step;
};

/** True when `target` lies inside the flashlight cone at `from` pointing along `aim`. */
export const inCone = (
  from: Vec,
  aim: number,
  target: Vec,
  half: number,
  length: number,
): boolean => {
  const d = distance(from, target);
  if (d > length) return false;
  if (d < 1e-9) return true;
  return Math.abs(foldAngle(Math.atan2(target.y - from.y, target.x - from.x) - aim)) <= half;
};

/** True when the segment a-b passes through a plant. */
export const blockedByPlant = (a: Vec, b: Vec): boolean => {
  const ex = b.x - a.x;
  const ey = b.y - a.y;
  const len2 = ex * ex + ey * ey;
  return PLANTS.some((p) => {
    const t =
      len2 < 1e-9 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * ex + (p.y - a.y) * ey) / len2));
    return Math.hypot(a.x + ex * t - p.x, a.y + ey * t - p.y) < PLANT_R;
  });
};
