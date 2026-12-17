import { type Battle, ENEMY_SPEED, FIXED_ONE } from "@web-games/crowd-cannon-core";

/** A point in arena units, written in place so the render loop allocates nothing. */
export interface Point {
  x: number;
  y: number;
}

export const lerp = (from: number, to: number, alpha: number): number => from + (to - from) * alpha;

/**
 * Where glim `i` is drawn, `alpha` (0..1) of the way from its previous tick to the current one.
 * Units move in straight lines between ticks, so the previous place is the current one minus the
 * velocity (units are compacted every tick, so an index does not name the same unit twice).
 */
export const glimPoint = (b: Battle, i: number, alpha: number, out: Point): void => {
  const back = 1 - alpha;
  out.x = ((b.gx[i] as number) - (b.gvx[i] as number) * back) / FIXED_ONE;
  out.y = lerp(b.gpy[i] as number, b.gy[i] as number, alpha) / FIXED_ONE;
};

/** Enemy `j`; a frozen enemy (Hush Bell) stands still. */
export const enemyPoint = (b: Battle, j: number, alpha: number, out: Point): void => {
  const frozen = (b.ef[j] as number) > 0;
  const back = frozen ? 0 : 1 - alpha;
  const speed = ENEMY_SPEED[b.et[j] as number] as number;
  out.x = ((b.ex[j] as number) - (frozen ? 0 : (b.evx[j] as number) * back)) / FIXED_ONE;
  out.y = ((b.ey[j] as number) - speed * back) / FIXED_ONE;
};

/** The integer triangle wave of a moving gate, the same formula the simulation uses. */
export const gateOffsetAt = (amp: number, period: number, phase: number, tick: number): number => {
  if (amp === 0) return 0;
  const m = (tick + phase) % period;
  const d = Math.abs(2 * m - period);
  return Math.floor((d * 2 * amp) / period) - amp;
};
