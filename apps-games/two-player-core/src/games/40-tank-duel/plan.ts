import type { HeuristicLevel } from "../../bot/heuristic";
import type { LevelTable } from "../../bot/types";
import { HEIGHT, ROCKS, SHELL_SPEED, TANK_RADIUS, TANK_SPEED, WIDTH } from "./constants";
import { blockedByRock, distanceToSegment } from "./geometry";
import type { TankSeatView } from "./types";

const DEG = Math.PI / 180;

export interface TankLevel {
  /** Steps the bot sees the rival and the shells late; never below the 8-step floor. */
  readonly delay: number;
  /** Steps between two decisions. */
  readonly period: number;
  /** Largest aim error in radians. */
  readonly aimError: number;
  /** Whether the bot leads a moving rival. */
  readonly lead: boolean;
  /** The distance it likes to keep from the rival. */
  readonly keep: number;
  /** Shells nearer than this to the tank are dodged; 0 means every shell on a collision course. */
  readonly dodgeRange: number;
  /** Cover from a rock: 0 never, 1 while reloading, 2 always. */
  readonly cover: 0 | 1 | 2;
}

/** 0.35 s, 0.2 s and 0.1 s late; the hard bot is held at the 8-step floor. */
export const TANK_LEVELS: LevelTable<TankLevel> = {
  1: { delay: 21, period: 6, aimError: 12 * DEG, lead: false, keep: 60, dodgeRange: 10, cover: 0 },
  2: { delay: 12, period: 4, aimError: 5 * DEG, lead: true, keep: 50, dodgeRange: 0, cover: 1 },
  3: { delay: 8, period: 3, aimError: 2 * DEG, lead: true, keep: 45, dodgeRange: 0, cover: 2 },
};

/** How much the heuristic scorer blurs the choice of direction. */
export const TANK_SCORING: LevelTable<HeuristicLevel> = {
  1: { noise: 0.3, random: 0.1 },
  2: { noise: 0.12, random: 0.02 },
  3: { noise: 0.03, random: 0 },
};

export interface Dir {
  readonly x: number;
  readonly y: number;
}

/** Sixteen stick directions plus "let go". */
export const DIRECTIONS: readonly Dir[] = [
  { x: 0, y: 0 },
  ...Array.from({ length: 16 }, (_, i) => ({
    x: Math.cos((i * Math.PI) / 8),
    y: Math.sin((i * Math.PI) / 8),
  })),
];

const HORIZON = 0.4;
const WALL_MARGIN = 8;
const ROCK_MARGIN = 4;
const SHELL_CLEAR = 8;

/** How good a move direction looks: clear of walls, rocks and shells, at a good range, maybe in cover. */
export const scoreMove = (view: TankSeatView, dir: Dir, setting: TankLevel): number => {
  const { own, rival } = view;
  const x = own.x + own.vx * 0.1 + dir.x * TANK_SPEED * HORIZON;
  const y = own.y + own.vy * 0.1 + dir.y * TANK_SPEED * HORIZON;
  let score = 0;
  const outside =
    Math.max(0, WALL_MARGIN - x) +
    Math.max(0, x - (WIDTH - WALL_MARGIN)) +
    Math.max(0, WALL_MARGIN - y) +
    Math.max(0, y - (HEIGHT - WALL_MARGIN));
  score -= outside * 3;
  for (const rock of ROCKS) {
    const gap = Math.hypot(x - rock.x, y - rock.y) - rock.r - TANK_RADIUS;
    if (gap < ROCK_MARGIN) score -= (ROCK_MARGIN - gap) * 4;
  }
  const range = Math.hypot(x - rival.x, y - rival.y);
  score -= Math.abs(range - setting.keep) * 0.3;
  // A loose circle round the rival: strafing is never worse than standing still.
  const toRival = Math.hypot(rival.x - own.x, rival.y - own.y) || 1;
  const tangent = { x: -(rival.y - own.y) / toRival, y: (rival.x - own.x) / toRival };
  const side = own.x < WIDTH / 2 ? 1 : -1;
  score += dir.x * tangent.x * side * 3 + dir.y * tangent.y * side * 3;
  for (const shell of view.shells) {
    if (shell.mine) continue;
    if (
      setting.dodgeRange > 0 &&
      Math.hypot(shell.x - own.x, shell.y - own.y) > setting.dodgeRange
    ) {
      continue;
    }
    const length = Math.min(shell.left, SHELL_SPEED) / SHELL_SPEED;
    const clear = distanceToSegment(
      x,
      y,
      shell.x,
      shell.y,
      shell.x + shell.vx * length,
      shell.y + shell.vy * length,
    );
    if (clear < SHELL_CLEAR) score -= (SHELL_CLEAR - clear) * 4;
  }
  const wantsCover = setting.cover === 2 || (setting.cover === 1 && own.reload > 0);
  if (wantsCover && blockedByRock(ROCKS, x, y, rival.x, rival.y)) score += 8;
  return score;
};

export interface AimPlan {
  /** Direction of the stick in the seat's own frame (radians). */
  readonly angle: number;
  /** Stick deflection: full to fire, a light touch to turn the barrel only. */
  readonly deflection: number;
}

/** Where to point the barrel and whether to hold fire; `error` is the level's aim error already drawn. */
export const planAim = (
  view: TankSeatView,
  setting: TankLevel,
  error: number,
  fireWindow: boolean,
): AimPlan => {
  const { own, rival } = view;
  const flight = setting.lead ? Math.hypot(rival.x - own.x, rival.y - own.y) / SHELL_SPEED : 0;
  const tx = rival.x + rival.vx * flight;
  const ty = rival.y + rival.vy * flight;
  const angle = Math.atan2(ty - own.y, tx - own.x) + error;
  const clear = setting.cover === 0 || !blockedByRock(ROCKS, own.x, own.y, tx, ty);
  return { angle, deflection: clear && fireWindow ? 1 : 0.3 };
};
