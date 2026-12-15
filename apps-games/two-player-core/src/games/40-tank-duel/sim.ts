import { sweepCircle } from "../../kits/physics";
import { otherSeat, type Seat } from "../../match/seats";
import {
  AUTO_CONE,
  AUTO_TURN,
  DT,
  HEIGHT,
  IMMUNE_TICKS,
  KNOCKBACK,
  MAX_SHELLS,
  RELOAD_TICKS,
  ROCKS,
  ROUND_TICKS,
  SHELL_RADIUS,
  SHELL_RANGE,
  SHELL_SPEED,
  TANK_ACCEL,
  TANK_RADIUS,
  TANK_SPEED,
  TURRET_TURN,
  WIDTH,
} from "./constants";
import { angleDiff, blockedByRock, turnToward } from "./geometry";
import type { Shell, Tank, TankEvent, TankState } from "./types";

const EPS = 1e-9;

/** Keeps a tank inside the walls and out of the rocks; the part of its velocity that pushes in is lost. */
export const resolveStatics = (tank: Tank): Tank => {
  let { x, y, vx, vy } = tank;
  for (let pass = 0; pass < 2; pass += 1) {
    if (x < TANK_RADIUS) [x, vx] = [TANK_RADIUS, Math.max(vx, 0)];
    if (x > WIDTH - TANK_RADIUS) [x, vx] = [WIDTH - TANK_RADIUS, Math.min(vx, 0)];
    if (y < TANK_RADIUS) [y, vy] = [TANK_RADIUS, Math.max(vy, 0)];
    if (y > HEIGHT - TANK_RADIUS) [y, vy] = [HEIGHT - TANK_RADIUS, Math.min(vy, 0)];
    for (const rock of ROCKS) {
      const dx = x - rock.x;
      const dy = y - rock.y;
      const reach = rock.r + TANK_RADIUS;
      const distance = Math.hypot(dx, dy);
      if (distance >= reach) continue;
      const nx = distance < EPS ? 0 : dx / distance;
      const ny = distance < EPS ? 1 : dy / distance;
      x = rock.x + nx * reach;
      y = rock.y + ny * reach;
      const inward = vx * nx + vy * ny;
      if (inward < 0) [vx, vy] = [vx - inward * nx, vy - inward * ny];
    }
  }
  return { ...tank, x, y, vx, vy };
};

/** One tank's driving: the hull's velocity chases the stick's, then walls and rocks push back. */
const drive = (tank: Tank): Tank => {
  const dx = tank.mx * TANK_SPEED - tank.vx;
  const dy = tank.my * TANK_SPEED - tank.vy;
  const need = Math.hypot(dx, dy);
  const reach = TANK_ACCEL * DT;
  const scale = need > reach ? reach / need : 1;
  const vx = tank.vx + dx * scale;
  const vy = tank.vy + dy * scale;
  const moved = resolveStatics({ ...tank, vx, vy, x: tank.x + vx * DT, y: tank.y + vy * DT });
  const speed = Math.hypot(moved.vx, moved.vy);
  return speed > 1 ? { ...moved, hull: Math.atan2(moved.vy, moved.vx) } : moved;
};

/** Tanks are solid to each other: pushed apart, no damage. */
const separate = (a: Tank, b: Tank): readonly [Tank, Tank] => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distance = Math.hypot(dx, dy);
  const reach = 2 * TANK_RADIUS;
  if (distance >= reach) return [a, b];
  const nx = distance < EPS ? 0 : dx / distance;
  const ny = distance < EPS ? 1 : dy / distance;
  const push = (reach - distance) / 2;
  return [
    resolveStatics({ ...a, x: a.x - nx * push, y: a.y - ny * push }),
    resolveStatics({ ...b, x: b.x + nx * push, y: b.y + ny * push }),
  ];
};

const angleTo = (from: Tank, to: Tank): number => Math.atan2(to.y - from.y, to.x - from.x);

/** The barrel follows the aim stick, or in the one-stick fallback the rival at a slower pace. */
const turn = (tank: Tank, rival: Tank, oneStick: boolean): Tank => ({
  ...tank,
  turret: oneStick
    ? turnToward(tank.turret, angleTo(tank, rival), AUTO_TURN)
    : turnToward(tank.turret, tank.aimAngle, TURRET_TURN),
});

const wantsToFire = (tank: Tank, rival: Tank, oneStick: boolean): boolean => {
  if (!oneStick) return tank.firing;
  if (Math.abs(angleDiff(tank.turret, angleTo(tank, rival))) > AUTO_CONE) return false;
  return !blockedByRock(ROCKS, tank.x, tank.y, rival.x, rival.y);
};

/** Spends the reload and adds a shell when the tank may fire. */
const maybeFire = (
  seat: Seat,
  tank: Tank,
  rival: Tank,
  shells: readonly Shell[],
  oneStick: boolean,
  events: TankEvent[],
): { tank: Tank; shell: Shell | null } => {
  const reload = Math.max(0, tank.reload - 1);
  const inFlight = shells.filter((shell) => shell.owner === seat).length;
  if (reload > 0 || inFlight >= MAX_SHELLS || !wantsToFire(tank, rival, oneStick)) {
    return { tank: { ...tank, reload }, shell: null };
  }
  const ux = Math.cos(tank.turret);
  const uy = Math.sin(tank.turret);
  const muzzle = TANK_RADIUS + SHELL_RADIUS + 0.1;
  events.push("fire");
  return {
    tank: { ...tank, reload: RELOAD_TICKS },
    shell: {
      x: tank.x + ux * muzzle,
      y: tank.y + uy * muzzle,
      vx: ux * SHELL_SPEED,
      vy: uy * SHELL_SPEED,
      owner: seat,
      left: SHELL_RANGE,
    },
  };
};

interface Flight {
  readonly shell: Shell | null;
  readonly hit: Seat | null;
  readonly spark: boolean;
}

/** One shell for one step: stopped by the first rock, wall or unprotected rival tank on its way. */
const fly = (shell: Shell, tanks: Readonly<Record<Seat, Tank>>): Flight => {
  const dx = shell.vx * DT;
  const dy = shell.vy * DT;
  const target = otherSeat(shell.owner);
  const foe = tanks[target];
  let best = Number.POSITIVE_INFINITY;
  let hit: Seat | null = null;
  for (const rock of ROCKS) {
    const sweep = sweepCircle(shell.x, shell.y, dx, dy, rock.x, rock.y, SHELL_RADIUS + rock.r);
    if (sweep && sweep.t < best) best = sweep.t;
  }
  if (foe.immune === 0 && foe.hp > 0) {
    const sweep = sweepCircle(shell.x, shell.y, dx, dy, foe.x, foe.y, SHELL_RADIUS + TANK_RADIUS);
    if (sweep && sweep.t <= best) {
      best = sweep.t;
      hit = target;
    }
  }
  if (best <= 1) return { shell: null, hit, spark: hit === null };
  const x = shell.x + dx;
  const y = shell.y + dy;
  const left = shell.left - Math.hypot(dx, dy);
  if (x < 0 || x > WIDTH || y < 0 || y > HEIGHT || left <= 0) {
    return { shell: null, hit: null, spark: true };
  }
  return { shell: { ...shell, x, y, left }, hit: null, spark: false };
};

const knock = (tank: Tank, shell: Shell): Tank => {
  const speed = Math.hypot(shell.vx, shell.vy);
  return resolveStatics({
    ...tank,
    x: tank.x + (shell.vx / speed) * KNOCKBACK,
    y: tank.y + (shell.vy / speed) * KNOCKBACK,
    hp: tank.hp - 1,
    immune: IMMUNE_TICKS,
  });
};

const settle = (tanks: Readonly<Record<Seat, Tank>>, tick: number): TankState["over"] => {
  const { p1, p2 } = tanks;
  if (p1.hp <= 0 || p2.hp <= 0) return p1.hp <= 0 && p2.hp <= 0 ? "draw" : p1.hp <= 0 ? "p2" : "p1";
  if (tick < ROUND_TICKS) return null;
  return p1.hp === p2.hp ? "draw" : p1.hp > p2.hp ? "p1" : "p2";
};

/** One fixed step: tanks drive and aim, shells fly and hit, the round may end. */
export const stepState = (state: TankState): TankState => {
  const tick = state.tick + 1;
  if (state.over !== null) return { ...state, tick, events: [] };
  const events: TankEvent[] = [];
  let [p1, p2] = separate(drive(state.tanks.p1), drive(state.tanks.p2));
  p1 = turn(p1, p2, state.oneStick);
  p2 = turn(p2, p1, state.oneStick);
  const first = maybeFire("p1", p1, p2, state.shells, state.oneStick, events);
  const second = maybeFire("p2", p2, p1, state.shells, state.oneStick, events);
  p1 = { ...first.tank, immune: Math.max(0, first.tank.immune - 1) };
  p2 = { ...second.tank, immune: Math.max(0, second.tank.immune - 1) };
  const flying = [...state.shells];
  for (const spawned of [first.shell, second.shell]) if (spawned) flying.push(spawned);
  const shells: Shell[] = [];
  const struck: Record<Seat, Tank> = { p1, p2 };
  for (const shell of flying) {
    const flight = fly(shell, struck);
    if (flight.hit !== null) {
      struck[flight.hit] = knock(struck[flight.hit], shell);
      events.push("hit");
    } else if (flight.spark) events.push("spark");
    if (flight.shell) shells.push(flight.shell);
  }
  return { ...state, tick, tanks: struck, shells, over: settle(struck, tick), events };
};
