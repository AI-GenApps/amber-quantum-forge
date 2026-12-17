import {
  BASE_LEFT,
  BASE_RIGHT,
  DECELERATION,
  LAUNCH_SPEED,
  POCKETS,
  PULL_MAX,
  PULL_MIN,
  SIZE,
  STRIKER_RADIUS,
} from "./constants";
import { nudgeStriker } from "./layout";
import { radiusOf } from "./table";
import type { Piece } from "./types";

/** A strike in the bot's own frame (it strikes up from the bottom): where to stand and the pull vector. */
export interface Shot {
  /** The striker's x on the baseline, in board units. */
  readonly x: number;
  readonly dx: number;
  readonly dy: number;
}

interface Point {
  readonly x: number;
  readonly y: number;
}

interface Option extends Shot {
  /** Rough quality from the geometry: a straighter cut and a shorter path are better. */
  readonly quality: number;
}

/** Baseline fractions the bot tries to stand on. */
const STANDS = [0.1, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9] as const;
/** Multiples of the speed that only just reaches the pocket. */
const SPEEDS = [1.25, 1.9, 3.1] as const;

/** The x values on the baseline the bot may stand at, after the striker has been nudged clear of pucks. */
const standsFor = (pieces: readonly Piece[], baseY: number): number[] => [
  ...new Set(
    STANDS.map((f) => nudgeStriker(pieces, baseY, BASE_LEFT + (BASE_RIGHT - BASE_LEFT) * f)),
  ),
];

const unit = (from: Point, to: Point): { x: number; y: number; length: number } => {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: (to.x - from.x) / length, y: (to.y - from.y) / length, length };
};

/** The pull that launches along `dir` at `speed`, kept inside the pull range. */
export const pullFor = (dir: Point, speed: number): { dx: number; dy: number } => {
  const length = Math.min(PULL_MAX, Math.max(PULL_MIN + 0.5, (speed / LAUNCH_SPEED) * PULL_MAX));
  return { dx: -dir.x * length, dy: -dir.y * length };
};

/** Where the striker must be when it touches `target` for the puck to leave toward `goal`. */
const ghostFor = (target: Piece, goal: Point): Point => {
  const away = unit(goal, target);
  const reach = STRIKER_RADIUS + radiusOf(target);
  return { x: target.x + away.x * reach, y: target.y + away.y * reach };
};

/** Images of a point across the three walls a striker can bank off (left, right, top). */
const wallImages = (point: Point): Point[] => [
  { x: -point.x, y: point.y },
  { x: 2 * SIZE - point.x, y: point.y },
  { x: point.x, y: -point.y },
];

/** Images of a pocket across the two walls opposite it: a target banked off a far cushion falls in. */
const pocketImages = (pocket: Point): Point[] => [
  { x: 2 * SIZE - pocket.x, y: pocket.y },
  { x: pocket.x, y: 2 * SIZE - pocket.y },
];

const speedToReach = (distance: number): number => Math.sqrt(2 * DECELERATION * distance);

const optionsFor = (stand: Point, target: Piece, goal: Point, route: number): Option[] => {
  const ghost = ghostFor(target, goal);
  const aim = unit(stand, ghost);
  const exit = unit(target, goal);
  const alignment = aim.x * exit.x + aim.y * exit.y;
  if (alignment < 0.3) return [];
  const distance = aim.length + exit.length;
  return SPEEDS.map((multiple) => {
    const pull = pullFor(aim, speedToReach(distance + route) * multiple);
    return { x: stand.x, ...pull, quality: alignment - 0.004 * distance - 0.1 * multiple };
  });
};

/** A striker bank: aim at the mirror of the ghost point, so the striker bounces off a cushion first. */
const bankOptions = (stand: Point, target: Piece, goal: Point): Option[] => {
  const ghost = ghostFor(target, goal);
  return wallImages(ghost).flatMap((mirror) => {
    const aim = unit(stand, mirror);
    const exit = unit(target, goal);
    const distance = aim.length + exit.length;
    const pull = pullFor(aim, speedToReach(distance) * 1.9);
    return [{ x: stand.x, ...pull, quality: 0.2 - 0.004 * distance }];
  });
};

/**
 * Every strike worth trying: for each stand on the baseline, each target and each pocket, a cut
 * shot at a few powers; with `banks` also a puck banked off a far cushion and a striker banked off
 * a cushion first. Sorted best first by the geometry alone; the bot then plays the leaders out.
 */
export const shotPool = (
  pieces: readonly Piece[],
  targets: readonly Piece[],
  baseY: number,
  banks: boolean,
  fixedX: number | null = null,
): Shot[] => {
  const stands = fixedX === null ? standsFor(pieces, baseY) : [fixedX];
  const all: Option[] = [];
  for (const sx of stands) {
    const stand = { x: sx, y: baseY };
    for (const target of targets) {
      for (const pocket of POCKETS) {
        all.push(...optionsFor(stand, target, pocket, 0));
        if (!banks) continue;
        all.push(...bankOptions(stand, target, pocket));
        for (const image of pocketImages(pocket)) {
          all.push(...optionsFor(stand, target, image, 12));
        }
      }
    }
  }
  return all.sort((a, b) => b.quality - a.quality).map(({ x, dx, dy }) => ({ x, dx, dy }));
};

/** Straight shots at the centre of each target, for a position where no cut shot works. */
export const straightShots = (
  pieces: readonly Piece[],
  targets: readonly Piece[],
  baseY: number,
  fixedX: number | null = null,
): Shot[] => {
  const stands = fixedX === null ? standsFor(pieces, baseY) : [fixedX];
  return stands.flatMap((sx) =>
    targets.flatMap((target) => {
      const aim = unit({ x: sx, y: baseY }, target);
      return SPEEDS.map((multiple) => ({
        x: sx,
        ...pullFor(aim, speedToReach(aim.length) * multiple),
      }));
    }),
  );
};
