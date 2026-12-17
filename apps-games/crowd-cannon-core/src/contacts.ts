import { addCharge } from "./charge";
import {
  ENEMY_CHARGE,
  ENEMY_DAMAGE,
  ENEMY_RADIUS,
  FIXED_ONE,
  GLIM_DAMAGE,
  GLIM_RADIUS,
  GLIM_SPENT_TICKS,
  GRID_COLS,
  GRID_ROWS,
  GRID_SHIFT,
} from "./constants";
import { type Battle, EV_ENEMY_DIED, EV_GLIM_DIED } from "./types";

const CELLS = GRID_COLS * GRID_ROWS;
/** Scratch grid, rebuilt from scratch each tick, so sharing it between battles is safe. */
const head = new Int32Array(CELLS);
const next = new Int32Array(512);
/** The largest enemy radius plus the glim radius, in cells of 32 units, rounded up. */
const REACH = 2;

const cellOf = (x: number, y: number): number => {
  let cx = x >> GRID_SHIFT;
  let cy = y >> GRID_SHIFT;
  if (cx < 0) cx = 0;
  else if (cx >= GRID_COLS) cx = GRID_COLS - 1;
  if (cy < 0) cy = 0;
  else if (cy >= GRID_ROWS) cy = GRID_ROWS - 1;
  return cy * GRID_COLS + cx;
};

/** Marks enemy `j` dead, feeds the charge meter when a glim did it. */
const killEnemy = (b: Battle, j: number, byGlim: boolean): void => {
  b.ehp[j] = 0;
  b.kills += 1;
  const kind = b.et[j] as number;
  if (byGlim) addCharge(b, ENEMY_CHARGE[kind] as number);
  if (b.events.length < 4096)
    b.events.push(EV_ENEMY_DIED, b.ex[j] as number, b.ey[j] as number, kind);
};

/** Deals `damage` to enemy `j` (no-op when already dead); returns true when it died. */
export const hurtEnemy = (b: Battle, j: number, damage: number, byGlim: boolean): boolean => {
  const hp = b.ehp[j] as number;
  if (hp <= 0) return false;
  b.ehp[j] = hp - damage;
  if (hp - damage <= 0) {
    killEnemy(b, j, byGlim);
    return true;
  }
  return false;
};

/**
 * Glim versus enemy contacts. Each glim resolves at most one contact per tick, with the lowest-id
 * enemy it overlaps; an enemy can be hit by any number of glims. A glim that survives is spent for
 * 12 ticks.
 */
export const resolveContacts = (b: Battle): void => {
  const enemies = b.ex.length;
  if (enemies === 0) return;
  head.fill(-1);
  for (let j = enemies - 1; j >= 0; j -= 1) {
    if ((b.ehp[j] as number) <= 0) continue;
    const cell = cellOf(b.ex[j] as number, b.ey[j] as number);
    next[j] = head[cell] as number;
    head[cell] = j;
  }
  const glimReach = GLIM_RADIUS * FIXED_ONE;
  for (let i = 0; i < b.gx.length; i += 1) {
    if ((b.ghp[i] as number) <= 0) continue;
    const spent = b.gs[i] as number;
    if (spent > 0) {
      b.gs[i] = spent - 1;
      continue;
    }
    const gx = b.gx[i] as number;
    const gy = b.gy[i] as number;
    const cxCell = Math.min(GRID_COLS - 1, Math.max(0, gx >> GRID_SHIFT));
    const cyCell = Math.min(GRID_ROWS - 1, Math.max(0, gy >> GRID_SHIFT));
    let best = -1;
    for (
      let cy = Math.max(0, cyCell - REACH);
      cy <= Math.min(GRID_ROWS - 1, cyCell + REACH);
      cy += 1
    ) {
      for (
        let cx = Math.max(0, cxCell - REACH);
        cx <= Math.min(GRID_COLS - 1, cxCell + REACH);
        cx += 1
      ) {
        for (let j = head[cy * GRID_COLS + cx] as number; j >= 0; j = next[j] as number) {
          if (best >= 0 && j > best) break;
          if ((b.ehp[j] as number) <= 0) continue;
          const reach = glimReach + (ENEMY_RADIUS[b.et[j] as number] as number) * FIXED_ONE;
          const dx = (b.ex[j] as number) - gx;
          const dy = (b.ey[j] as number) - gy;
          if (dx * dx + dy * dy <= reach * reach && (best < 0 || j < best)) best = j;
        }
      }
    }
    if (best < 0) continue;
    const kind = b.et[best] as number;
    const left = (b.ghp[i] as number) - (ENEMY_DAMAGE[kind] as number);
    b.ghp[i] = left;
    if (left <= 0) {
      if (b.events.length < 4096) b.events.push(EV_GLIM_DIED, gx, gy, 0);
    } else {
      b.gs[i] = GLIM_SPENT_TICKS;
    }
    hurtEnemy(b, best, GLIM_DAMAGE, true);
  }
};
