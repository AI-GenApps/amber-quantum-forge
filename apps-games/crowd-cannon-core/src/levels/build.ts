import { ENEMY_HITS } from "../constants";
import type { BarrierDef, EnemyKind, GateDef, GateKind, Tint, WaveDef } from "../types";

export interface GateOptions {
  readonly tint?: Tint;
  /** Moving gate: amplitude, period (ticks) and phase. */
  readonly amp?: number;
  readonly period?: number;
  readonly phase?: number;
}

const gate = (
  kind: GateKind,
  n: number,
  y: number,
  x0: number,
  x1: number,
  o: GateOptions = {},
): GateDef => ({
  kind,
  n,
  y,
  x0,
  x1,
  tint: o.tint ?? -1,
  amp: o.amp ?? 0,
  period: o.amp ? (o.period ?? 480) : 0,
  phase: o.amp ? (o.phase ?? 0) : 0,
});

/** x2, x3, x4: the stream is multiplied. */
export const mul = (y: number, x0: number, x1: number, k: number, o?: GateOptions): GateDef =>
  gate(0, k, y, x0, x1, o);
/** +N: a pool of N clones, refilled after 3 idle seconds. */
export const add = (y: number, x0: number, x1: number, n: number, o?: GateOptions): GateDef =>
  gate(1, n, y, x0, x1, o);
/** -N: a toll of N glims, refilled after 3 idle seconds. */
export const sub = (y: number, x0: number, x1: number, n: number, o?: GateOptions): GateDef =>
  gate(2, n, y, x0, x1, o);
/** /2: every second glim dies. */
export const half = (y: number, x0: number, x1: number, o?: GateOptions): GateDef =>
  gate(3, 0, y, x0, x1, o);
/** Prism: spreads the stream left and right, no gain. */
export const split = (y: number, x0: number, x1: number, o?: GateOptions): GateDef =>
  gate(4, 0, y, x0, x1, o);
export const barrier = (y: number, x0: number, x1: number): BarrierDef => ({ y, x0, x1 });

/** One row of a wave plan: when, who, its weight in the budget, spacing and the x range. */
export type PlanRow = readonly [
  at: number,
  type: EnemyKind,
  weight: number,
  spacing: number,
  x0: number,
  x1: number,
  phase?: number,
  burrow?: 0 | 1 | 2,
];

export const MURK: EnemyKind = 0;
export const CRAWL: EnemyKind = 1;
export const HULK_K: EnemyKind = 2;
export const WARD: EnemyKind = 3;

/**
 * Turns a plan into waves: `budget` is the total enemy strength in hits (a Murkling is 1, a Hulk 8,
 * a Warden 20) and each row gets its share by weight. The counts are plain integers in the result.
 */
export const plan = (budget: number, rows: readonly PlanRow[]): WaveDef[] => {
  const total = rows.reduce((sum, row) => sum + row[2], 0);
  return rows.map(([at, type, weight, spacing, x0, x1, phase = 0, burrow = 0]) => ({
    at,
    type,
    count: Math.max(1, Math.round((budget * weight) / total / (ENEMY_HITS[type] as number))),
    spacing,
    x0,
    x1,
    phase,
    burrow,
  }));
};

/** Three rows of one kind of enemy at once: left, middle and right of the field (weight is split evenly). */
export const across = (
  at: number,
  type: EnemyKind,
  weight: number,
  spacing: number,
  phase = 0,
): PlanRow[] => [
  [at, type, weight / 3, spacing, 60, 330, phase],
  [at, type, weight / 3, spacing, 330, 670, phase],
  [at, type, weight / 3, spacing, 670, 940, phase],
];

/** Flank burrows: units come in from the left and right edge at the same time. */
export const burrows = (
  at: number,
  type: EnemyKind,
  weight: number,
  spacing: number,
  phase = 0,
): PlanRow[] => [
  [at, type, weight / 2, spacing, 0, 0, phase, 1],
  [at, type, weight / 2, spacing, 0, 0, phase, 2],
];
