import { pushGlim } from "./battle";
import { addCharge } from "./charge";
import {
  BARRIER_HALF_THICKNESS,
  CHARGE_GATE_CLONE,
  CHARGE_OVERLOAD,
  FIXED_ONE,
  GATE_ADD,
  GATE_HALF,
  GATE_MUL,
  GATE_REFILL_TICKS,
  GATE_SPLIT,
  GATE_SUB,
  GLIM_DAMAGE,
  GLIM_RADIUS,
  MAX_FRIENDLY_UNITS,
  SPLIT_SPEED,
} from "./constants";
import { type Battle, EV_GATE, EV_GLIM_DIED, EV_OVERLOAD, type GateDef } from "./types";

/** The integer triangle wave of a moving gate: -amp..amp, amp at phase 0. No trigonometry. */
export const gateOffset = (g: GateDef, tick: number): number => {
  if (g.amp === 0) return 0;
  const m = (tick + g.phase) % g.period;
  const d = Math.abs(2 * m - g.period);
  return Math.floor((d * 2 * g.amp) / g.period) - g.amp;
};

/** Left and right edge of a gate at `tick`, in arena units. */
export const gateSpan = (g: GateDef, tick: number): [number, number] => {
  const off = gateOffset(g, tick);
  return [g.x0 + off, g.x1 + off];
};

const note = (b: Battle, type: number, x: number, y: number, c: number): void => {
  if (b.events.length < 4096) b.events.push(type, x, y, c);
};

const clone = (b: Battle, i: number, dx: number, vx: number, mask: number): void => {
  if (b.gx.length >= MAX_FRIENDLY_UNITS) {
    // Overload: a clone the cap refuses becomes charge instead.
    addCharge(b, CHARGE_OVERLOAD);
    note(b, EV_OVERLOAD, b.gx[i] as number, b.gy[i] as number, 0);
    return;
  }
  pushGlim(
    b,
    (b.gx[i] as number) + dx * FIXED_ONE,
    b.gy[i] as number,
    b.gpy[i] as number,
    vx,
    b.gvy[i] as number,
    b.ghp[i] as number,
    b.gt[i] as number,
    mask,
  );
  addCharge(b, CHARGE_GATE_CLONE);
};

/** Applies every gate to the glims that cross it this tick (gates by id, glims by id). */
export const crossGates = (b: Battle): void => {
  const gates = b.level.gates;
  for (let g = 0; g < gates.length; g += 1) {
    const gate = gates[g];
    if (gate === undefined) continue;
    const gy = gate.y * FIXED_ONE;
    const [left, right] = gateSpan(gate, b.tick);
    const x0 = left * FIXED_ONE;
    const x1 = right * FIXED_ONE;
    const bit = 1 << g;
    let crossed = false;
    for (let i = 0; i < b.gx.length; i += 1) {
      if ((b.ghp[i] as number) <= 0 || ((b.gm[i] as number) & bit) !== 0) continue;
      if ((b.gpy[i] as number) <= gy || (b.gy[i] as number) > gy) continue;
      const x = b.gx[i] as number;
      if (x < x0 || x > x1) continue;
      const tint = b.gt[i] as number;
      if (gate.tint >= 0 && gate.tint !== tint) continue;
      const mask = (b.gm[i] as number) | bit;
      b.gm[i] = mask;
      crossed = true;
      note(b, EV_GATE, x, gy, g);
      switch (gate.kind) {
        case GATE_MUL:
          for (let c = 1; c < gate.n; c += 1) {
            const side = c & 1 ? 1 : -1;
            clone(b, i, side * 6 * ((c + 1) >> 1), b.gvx[i] as number, mask);
          }
          break;
        case GATE_ADD:
          if ((b.gpool[g] as number) > 0) {
            b.gpool[g] = (b.gpool[g] as number) - 1;
            clone(b, i, 6, b.gvx[i] as number, mask);
          }
          break;
        case GATE_SUB:
          if ((b.gpool[g] as number) > 0) {
            b.gpool[g] = (b.gpool[g] as number) - 1;
            b.ghp[i] = 0;
            note(b, EV_GLIM_DIED, x, gy, 1);
          }
          break;
        case GATE_HALF:
          if (b.gpar[g] === 1) {
            b.gpar[g] = 0;
            b.ghp[i] = 0;
            note(b, EV_GLIM_DIED, x, gy, 1);
          } else {
            b.gpar[g] = 1;
          }
          break;
        case GATE_SPLIT: {
          // Alternate left and right: the stream spreads, the count stays the same.
          const dir = b.gpar[g] === 1 ? 1 : -1;
          b.gpar[g] = b.gpar[g] === 1 ? 0 : 1;
          b.gvx[i] = dir * SPLIT_SPEED;
          break;
        }
        default:
          break;
      }
    }
    // Pools refill after 180 ticks without a crossing.
    if (crossed) {
      b.gidle[g] = 0;
    } else if (gate.kind === GATE_ADD || gate.kind === GATE_SUB) {
      const idle = (b.gidle[g] as number) + 1;
      if (idle >= GATE_REFILL_TICKS) {
        b.gpool[g] = gate.n;
        b.gidle[g] = 0;
      } else {
        b.gidle[g] = idle;
      }
    }
  }
};

/** Glims that touch a barrier die and wear it down; a barrier at 0 hit points is gone. */
export const hitBarriers = (b: Battle): void => {
  const barriers = b.level.barriers;
  for (let k = 0; k < barriers.length; k += 1) {
    if ((b.bhp[k] as number) <= 0) continue;
    const bar = barriers[k];
    if (bar === undefined) continue;
    const top = (bar.y - BARRIER_HALF_THICKNESS - GLIM_RADIUS) * FIXED_ONE;
    const bottom = (bar.y + BARRIER_HALF_THICKNESS + GLIM_RADIUS) * FIXED_ONE;
    for (let i = 0; i < b.gx.length; i += 1) {
      if ((b.ghp[i] as number) <= 0) continue;
      const y = b.gy[i] as number;
      const x = b.gx[i] as number;
      if (y < top || y > bottom || x < bar.x0 * FIXED_ONE || x > bar.x1 * FIXED_ONE) continue;
      b.ghp[i] = 0;
      note(b, EV_GLIM_DIED, x, y, 2);
      b.bhp[k] = (b.bhp[k] as number) - GLIM_DAMAGE;
      if ((b.bhp[k] as number) <= 0) break;
    }
  }
};
