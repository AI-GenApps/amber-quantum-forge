import { clamp } from "../../kits/physics/math";
import {
  DT,
  GOAL_LEFT,
  GOAL_RIGHT,
  KEEPER_RADIUS,
  KEEPER_SPEED,
  PITCH_HEIGHT,
  PITCH_WIDTH,
  PLAYER_ACCEL,
  PLAYER_BOUNCE,
  PLAYER_BRAKE,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  SUBSTEPS,
} from "./constants";
import type { Mover } from "./types";

const EPS = 1e-9;

/** One step of a field player's velocity: toward the stick's speed, or braking when the stick is off. */
export const steerVelocity = (field: Mover, sx: number, sy: number): Mover => {
  if (sx === 0 && sy === 0) {
    const speed = Math.hypot(field.vx, field.vy);
    if (speed < EPS) return field;
    const scale = Math.max(0, speed - PLAYER_BRAKE * DT) / speed;
    return { ...field, vx: field.vx * scale, vy: field.vy * scale };
  }
  const dx = sx * PLAYER_SPEED - field.vx;
  const dy = sy * PLAYER_SPEED - field.vy;
  const need = Math.hypot(dx, dy);
  const reach = PLAYER_ACCEL * DT;
  const scale = need > reach ? reach / need : 1;
  return { ...field, vx: field.vx + dx * scale, vy: field.vy + dy * scale };
};

/** Moves a field player for one substep; the pitch's edges stop it and take the speed into them. */
export const moveField = (field: Mover): Mover => {
  const dt = DT / SUBSTEPS;
  const x = field.x + field.vx * dt;
  const y = field.y + field.vy * dt;
  const left = PLAYER_RADIUS;
  const right = PITCH_WIDTH - PLAYER_RADIUS;
  const top = PLAYER_RADIUS;
  const bottom = PITCH_HEIGHT - PLAYER_RADIUS;
  const cx = clamp(x, left, right);
  const cy = clamp(y, top, bottom);
  return {
    x: cx,
    y: cy,
    vx: cx === x ? field.vx : 0,
    vy: cy === y ? field.vy : 0,
  };
};

/** The keeper slides along its goal line toward `targetX`, never faster than its speed. */
export const moveKeeper = (keeper: Mover, targetX: number): Mover => {
  const goal = clamp(targetX, GOAL_LEFT + KEEPER_RADIUS, GOAL_RIGHT - KEEPER_RADIUS);
  const vx = clamp((goal - keeper.x) / DT, -KEEPER_SPEED, KEEPER_SPEED);
  const x = clamp(
    keeper.x + (vx * DT) / SUBSTEPS,
    GOAL_LEFT + KEEPER_RADIUS,
    GOAL_RIGHT - KEEPER_RADIUS,
  );
  return { ...keeper, x, vx, vy: 0 };
};

/** Two field players: pushed apart, then a bounce that shares the closing speed (equal masses). */
export const collidePlayers = (a: Mover, b: Mover): readonly [Mover, Mover] => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distance = Math.hypot(dx, dy);
  const reach = 2 * PLAYER_RADIUS;
  if (distance >= reach) return [a, b];
  const nx = distance < EPS ? 0 : dx / distance;
  const ny = distance < EPS ? 1 : dy / distance;
  const push = (reach - distance) / 2;
  const apartA = { ...a, x: a.x - nx * push, y: a.y - ny * push };
  const apartB = { ...b, x: b.x + nx * push, y: b.y + ny * push };
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (closing <= 0) return [apartA, apartB];
  const share = ((1 + PLAYER_BOUNCE) / 2) * closing;
  return [
    { ...apartA, vx: a.vx - nx * share, vy: a.vy - ny * share },
    { ...apartB, vx: b.vx + nx * share, vy: b.vy + ny * share },
  ];
};

/** A field player against a keeper, who does not give way. */
export const collideKeeper = (player: Mover, keeper: Mover): Mover => {
  const dx = player.x - keeper.x;
  const dy = player.y - keeper.y;
  const distance = Math.hypot(dx, dy);
  const reach = PLAYER_RADIUS + KEEPER_RADIUS;
  if (distance >= reach) return player;
  const nx = distance < EPS ? 0 : dx / distance;
  const ny = distance < EPS ? 1 : dy / distance;
  const moved = { ...player, x: keeper.x + nx * reach, y: keeper.y + ny * reach };
  const closing = (keeper.vx - player.vx) * nx + (keeper.vy - player.vy) * ny;
  if (closing <= 0) return moved;
  const gain = (1 + PLAYER_BOUNCE) * closing;
  return { ...moved, vx: player.vx + nx * gain, vy: player.vy + ny * gain };
};
