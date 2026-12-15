import { pushGlim } from "./battle";
import { releaseChampion, updateChampion } from "./champions";
import { addCharge } from "./charge";
import {
  AIM_MAX,
  ARENA_WIDTH,
  CANNON_MAX_X,
  CANNON_MIN_X,
  CANNON_SPEED,
  CANNON_Y,
  CHARGE_MAX,
  CHARGE_PASSIVE,
  ENEMY_LEAK,
  ENEMY_SPEED,
  FIXED_ONE,
  GLIM_SPEED,
  GLIM_SPREAD,
  LOST,
  MAX_FRIENDLY_UNITS,
  MAX_RUN_TICKS,
  MUZZLE_Y,
  NO_CHAMPION,
  PLAYING,
  SWAP_COOLDOWN,
  TOWER_Y,
  WEAVER,
  WON,
} from "./constants";
import { resolveContacts } from "./contacts";
import { crossGates, hitBarriers } from "./gates";
import { draw } from "./rng";
import { spawnWaves, startPhaseWaves } from "./spawn";
import { type Battle, EV_END, EV_LEAK, EV_PHASE, EV_TOWER_HIT, type Input } from "./types";

/** The cannon x (Q8) a quantised aim (0..1023) stands for. */
export const aimToX = (aimX: number): number =>
  (CANNON_MIN_X + Math.floor((aimX * (CANNON_MAX_X - CANNON_MIN_X)) / AIM_MAX)) * FIXED_ONE;

const note = (b: Battle, type: number, x: number, y: number, c: number): void => {
  if (b.events.length < 4096) b.events.push(type, x, y, c);
};

const moveCannon = (b: Battle, input: Input): void => {
  const target = aimToX(input.aimX);
  const stepMax = CANNON_SPEED * FIXED_ONE;
  const delta = target - b.cx;
  b.cx += delta > stepMax ? stepMax : delta < -stepMax ? -stepMax : delta;
  if (b.swapCd > 0) b.swapCd -= 1;
  if (input.swap === true && b.level.tint && b.swapCd === 0) {
    b.tint = b.tint === 0 ? 1 : 0;
    b.swapCd = SWAP_COOLDOWN;
  }
};

const fireCannon = (b: Battle): void => {
  const haste = b.chKind === WEAVER;
  const base = b.stats.fireInterval;
  // Tenths of a tick; the accumulator gains 100 a tick, so a glim is due every `interval * 10`.
  const interval = haste ? Math.max(40, base >> 1) : base;
  b.fireAcc += 100 + b.stats.fireBonus;
  while (b.fireAcc >= interval * 10) {
    b.fireAcc -= interval * 10;
    if (b.gx.length >= MAX_FRIENDLY_UNITS) continue;
    const vx = GLIM_SPREAD[draw(b, GLIM_SPREAD.length)] as number;
    pushGlim(
      b,
      b.cx,
      MUZZLE_Y * FIXED_ONE,
      MUZZLE_Y * FIXED_ONE,
      vx,
      -GLIM_SPEED,
      b.stats.glimHp,
      b.tint,
      0,
    );
  }
};

const moveUnits = (b: Battle): void => {
  const maxX = ARENA_WIDTH * FIXED_ONE;
  for (let i = 0; i < b.gx.length; i += 1) {
    b.gpy[i] = b.gy[i] as number;
    b.gy[i] = (b.gy[i] as number) + (b.gvy[i] as number);
    const x = (b.gx[i] as number) + (b.gvx[i] as number);
    b.gx[i] = x;
    if (x < 0 || x > maxX) b.ghp[i] = 0;
  }
  const lo = 20 * FIXED_ONE;
  const hi = (ARENA_WIDTH - 20) * FIXED_ONE;
  for (let j = 0; j < b.ex.length; j += 1) {
    const frozen = b.ef[j] as number;
    if (frozen > 0) {
      b.ef[j] = frozen - 1;
      continue;
    }
    b.ey[j] = (b.ey[j] as number) + (ENEMY_SPEED[b.et[j] as number] as number);
    const x = (b.ex[j] as number) + (b.evx[j] as number);
    b.ex[j] = x < lo ? lo : x > hi ? hi : x;
  }
};

/** Glims reaching the tower line hit it; enemies reaching the cannon line leak. */
const resolveLines = (b: Battle): void => {
  const towerLine = TOWER_Y * FIXED_ONE;
  const hit = b.level.shield ? 5 : 10;
  for (let i = 0; i < b.gx.length; i += 1) {
    if ((b.ghp[i] as number) > 0 && (b.gy[i] as number) <= towerLine) {
      b.ghp[i] = 0;
      b.towerHp -= hit;
      note(b, EV_TOWER_HIT, b.gx[i] as number, towerLine, hit);
    }
  }
  const cannonLine = CANNON_Y * FIXED_ONE;
  for (let j = 0; j < b.ex.length; j += 1) {
    if ((b.ehp[j] as number) > 0 && (b.ey[j] as number) >= cannonLine) {
      b.ehp[j] = 0;
      const leak = ENEMY_LEAK[b.et[j] as number] as number;
      b.integrity -= leak;
      note(b, EV_LEAK, b.ex[j] as number, cannonLine, leak);
    }
  }
};

/** Removes the dead (stable, so ids stay in creation order). */
const compact = (b: Battle): void => {
  let k = 0;
  const gl = b.gx.length;
  for (let i = 0; i < gl; i += 1) {
    if ((b.ghp[i] as number) <= 0) continue;
    if (k !== i) {
      b.gx[k] = b.gx[i] as number;
      b.gy[k] = b.gy[i] as number;
      b.gpy[k] = b.gpy[i] as number;
      b.gvx[k] = b.gvx[i] as number;
      b.gvy[k] = b.gvy[i] as number;
      b.ghp[k] = b.ghp[i] as number;
      b.gt[k] = b.gt[i] as number;
      b.gs[k] = b.gs[i] as number;
      b.gm[k] = b.gm[i] as number;
    }
    k += 1;
  }
  b.gx.length = b.gy.length = b.gpy.length = b.gvx.length = b.gvy.length = k;
  b.ghp.length = b.gt.length = b.gs.length = b.gm.length = k;
  k = 0;
  const el = b.ex.length;
  for (let j = 0; j < el; j += 1) {
    if ((b.ehp[j] as number) <= 0) continue;
    if (k !== j) {
      b.ex[k] = b.ex[j] as number;
      b.ey[k] = b.ey[j] as number;
      b.evx[k] = b.evx[j] as number;
      b.ehp[k] = b.ehp[j] as number;
      b.et[k] = b.et[j] as number;
      b.ef[k] = b.ef[j] as number;
      b.ek[k] = b.ek[j] as number;
    }
    k += 1;
  }
  b.ex.length = b.ey.length = b.evx.length = b.ehp.length = k;
  b.et.length = b.ef.length = b.ek.length = k;
};

/** Stars of a win: 1 win, 2 with half the integrity, 3 under par with 80 % integrity. */
export const starsOf = (b: Battle): number => {
  if (b.status !== WON) return 0;
  const { maxIntegrity, parTicks } = b.stats;
  if (b.endTick <= parTicks && b.integrity * 5 >= maxIntegrity * 4) return 3;
  if (b.integrity * 2 >= maxIntegrity) return 2;
  return 1;
};

const finish = (b: Battle, status: number): void => {
  b.status = status;
  b.endTick = b.tick;
  b.survivors = b.ghp.length;
  b.stars = starsOf(b);
  note(b, EV_END, status, b.tick, b.stars);
};

/**
 * Advances the battle by exactly one tick (1/60 s) with `input`. A deterministic function of the
 * state and the input: no clock, no `Math.random`, integer arithmetic only. For speed the state is
 * updated in place and returned; use `cloneBattle` first (or `stepped`) to keep the old state.
 */
export const step = (b: Battle, input: Input): Battle => {
  if (b.status !== PLAYING) return b;
  b.events.length = 0;
  moveCannon(b, input);
  if (
    input.fireChampion &&
    b.charge >= CHARGE_MAX &&
    b.chKind === NO_CHAMPION &&
    b.stats.champion !== NO_CHAMPION
  ) {
    releaseChampion(b);
  }
  fireCannon(b);
  spawnWaves(b);
  moveUnits(b);
  crossGates(b);
  hitBarriers(b);
  resolveContacts(b);
  resolveLines(b);
  updateChampion(b);
  addCharge(b, CHARGE_PASSIVE);
  compact(b);
  b.tick += 1;
  const phases = b.level.phases;
  while (b.phase < phases.length && b.towerHp * 100 <= b.towerMax * (phases[b.phase] as number)) {
    b.phase += 1;
    startPhaseWaves(b, b.phase);
    note(b, EV_PHASE, b.phase, 0, 0);
  }
  if (b.towerHp <= 0) finish(b, WON);
  else if (b.integrity <= 0 || b.tick >= MAX_RUN_TICKS) finish(b, LOST);
  return b;
};
