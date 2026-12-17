import type { Rng } from "@web-games/kit";
import { clamp } from "../../kits/physics/math";
import type { PerSeat, Seat } from "../../match/seats";
import {
  COMET_ACCEL,
  COMET_RADIUS,
  COMET_SPEED,
  DT,
  HEIGHT,
  HOLE_RADIUS,
  HOLE_SPEED,
  HOLES,
  PULL,
  PULL_RANGE,
  STAR_FROM_COMET,
  STAR_FROM_HOLE,
  STAR_FROM_LAST,
  STAR_MARGIN,
  STARTS,
  WALL_BOUNCE,
  WIDTH,
} from "./constants";
import type { Comet, Mover, Point } from "./types";

export const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** The stick as a world-frame vector: the top seat's field is turned half a turn from its own. */
export const worldStick = (seat: Seat, x: number, y: number): Point => {
  const length = Math.hypot(x, y);
  const scale = length > 1 ? 1 / length : 1;
  return seat === "p1" ? { x: x * scale, y: 0 - y * scale } : { x: 0 - x * scale, y: y * scale };
};

export const respawned = (seat: Seat, immune: number): Comet => ({
  ...STARTS[seat],
  vx: 0,
  vy: 0,
  stick: { x: 0, y: 0 },
  stun: 0,
  immune,
});

/** Keeps `value` inside the walls; a wall turns the speed around and keeps `keep` of it. */
const bounce = (value: number, speed: number, low: number, high: number, keep: number) =>
  value < low
    ? { value: low, speed: Math.abs(speed) * keep }
    : value > high
      ? { value: high, speed: -Math.abs(speed) * keep }
      : { value, speed };

/** One step of a comet in play: accelerate toward the stick, feel the holes' pull, move, bounce off walls. */
export const flyComet = (comet: Comet, holes: readonly Mover[]): Comet => {
  const wantX = comet.stick.x * COMET_SPEED;
  const wantY = comet.stick.y * COMET_SPEED;
  const dx = wantX - comet.vx;
  const dy = wantY - comet.vy;
  const gap = Math.hypot(dx, dy);
  const reach = COMET_ACCEL * DT;
  const share = gap > reach ? reach / gap : 1;
  let vx = comet.vx + dx * share;
  let vy = comet.vy + dy * share;
  for (const hole of holes) {
    const away = distance(comet, hole);
    if (away < PULL_RANGE && away > 0) {
      vx += ((hole.x - comet.x) / away) * PULL * DT;
      vy += ((hole.y - comet.y) / away) * PULL * DT;
    }
  }
  const x = bounce(comet.x + vx * DT, vx, COMET_RADIUS, WIDTH - COMET_RADIUS, WALL_BOUNCE);
  const y = bounce(comet.y + vy * DT, vy, COMET_RADIUS, HEIGHT - COMET_RADIUS, WALL_BOUNCE);
  return { ...comet, x: x.value, y: y.value, vx: x.speed, vy: y.speed };
};

/** One step of a black hole: it drifts and bounces off the walls. */
export const driftHole = (hole: Mover): Mover => {
  const x = bounce(hole.x + hole.vx * DT, hole.vx, HOLE_RADIUS, WIDTH - HOLE_RADIUS, 1);
  const y = bounce(hole.y + hole.vy * DT, hole.vy, HOLE_RADIUS, HEIGHT - HOLE_RADIUS, 1);
  return { x: x.value, y: y.value, vx: x.speed, vy: y.speed };
};

/** The two black holes, rolled from the seed in the middle band, away from both starts and each other. */
export const rollHoles = (rng: Rng): readonly Mover[] => {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const holes = Array.from({ length: HOLES }, (): Mover => {
      const heading = rng.float(0, Math.PI * 2);
      return {
        x: rng.float(20, WIDTH - 20),
        y: rng.float(55, 105),
        vx: Math.cos(heading) * HOLE_SPEED,
        vy: Math.sin(heading) * HOLE_SPEED,
      };
    });
    const [a, b] = holes as [Mover, Mover];
    if (distance(a, b) >= 3 * HOLE_RADIUS) return holes;
  }
  return FALLBACK_HOLES;
};

export const FALLBACK_HOLES: readonly Mover[] = [
  { x: 30, y: 80, vx: HOLE_SPEED, vy: 0 },
  { x: 70, y: 80, vx: -HOLE_SPEED, vy: 0 },
];

/** Where a star may appear: clear of every hole, of the comets in play and of the last star. */
const roomFor = (
  point: Point,
  holes: readonly Mover[],
  comets: readonly Comet[],
  last: Point | null,
): boolean =>
  holes.every((hole) => distance(point, hole) >= STAR_FROM_HOLE) &&
  comets.every((comet) => comet.stun > 0 || distance(point, comet) >= STAR_FROM_COMET) &&
  (last === null || distance(point, last) >= STAR_FROM_LAST);

/** Spots tried when a random roll finds no room: a coarse grid over the field. */
const GRID: readonly Point[] = Array.from({ length: 5 * 8 }, (_, i) => ({
  x: STAR_MARGIN + ((i % 5) * (WIDTH - 2 * STAR_MARGIN)) / 4,
  y: STAR_MARGIN + (Math.floor(i / 5) * (HEIGHT - 2 * STAR_MARGIN)) / 7,
}));

export const spawnPoint = (
  rng: Rng,
  holes: readonly Mover[],
  comets: PerSeat<Comet>,
  last: Point | null,
): Point => {
  const both = [comets.p1, comets.p2];
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const point = {
      x: clamp(rng.float(STAR_MARGIN, WIDTH - STAR_MARGIN), STAR_MARGIN, WIDTH - STAR_MARGIN),
      y: rng.float(STAR_MARGIN, HEIGHT - STAR_MARGIN),
    };
    if (roomFor(point, holes, both, last)) return point;
  }
  return GRID.find((point) => roomFor(point, holes, both, last)) ?? { x: WIDTH / 2, y: HEIGHT / 2 };
};
