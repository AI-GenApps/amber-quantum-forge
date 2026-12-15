import type { Seat } from "../../match/seats";
import { HEIGHT, WIDTH } from "./constants";
import type { Shell, ShellView, Tank, TankView } from "./types";

/** Seat 2 sees the arena turned half a turn; the same call maps either way. */
export const toWorld = (seat: Seat, point: { x: number; y: number }): { x: number; y: number } =>
  seat === "p1" ? point : { x: WIDTH - point.x, y: HEIGHT - point.y };

export const fromWorld = toWorld;

/** A direction in the world frame turned into the seat's own frame (and back). */
export const vectorToWorld = (
  seat: Seat,
  vector: { x: number; y: number },
): { x: number; y: number } => (seat === "p1" ? vector : { x: -vector.x, y: -vector.y });

export const vectorFromWorld = vectorToWorld;

export const angleFromWorld = (seat: Seat, angle: number): number =>
  seat === "p1" ? angle : angle + Math.PI;

export const tankFromWorld = (seat: Seat, tank: Tank): TankView => {
  const at = fromWorld(seat, tank);
  const v = vectorFromWorld(seat, { x: tank.vx, y: tank.vy });
  return {
    x: at.x,
    y: at.y,
    vx: v.x,
    vy: v.y,
    hp: tank.hp,
    hull: angleFromWorld(seat, tank.hull),
    turret: angleFromWorld(seat, tank.turret),
    reload: tank.reload,
    immune: tank.immune,
  };
};

export const shellFromWorld = (seat: Seat, shell: Shell): ShellView => {
  const at = fromWorld(seat, shell);
  const v = vectorFromWorld(seat, { x: shell.vx, y: shell.vy });
  return { x: at.x, y: at.y, vx: v.x, vy: v.y, mine: shell.owner === seat, left: shell.left };
};
