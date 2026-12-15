/** Plain-JSON data types of the simulation. Everything here survives `JSON.parse(JSON.stringify(x))`. */

export type GateKind = 0 | 1 | 2 | 3 | 4;
export type EnemyKind = 0 | 1 | 2 | 3;
/** -1 = any glim, 0 = warm, 1 = cool. */
export type Tint = -1 | 0 | 1;

export interface GateDef {
  readonly kind: GateKind;
  /** Multiplier k, pool size n, or 0 for kinds without a number. */
  readonly n: number;
  /** Centre y, arena units. */
  readonly y: number;
  readonly x0: number;
  readonly x1: number;
  readonly tint: Tint;
  /** Moving gate: amplitude (0 = static), period in ticks and phase in 0..period-1. */
  readonly amp: number;
  readonly period: number;
  readonly phase: number;
}

export interface BarrierDef {
  readonly y: number;
  readonly x0: number;
  readonly x1: number;
}

export interface WaveDef {
  /** Tick (or ticks after the phase trigger) where the first unit appears. */
  readonly at: number;
  readonly type: EnemyKind;
  readonly count: number;
  /** Ticks between two units (0 = all at once). */
  readonly spacing: number;
  readonly x0: number;
  readonly x1: number;
  /** 0 = from the start; n = when the n-th phase threshold of the tower is crossed. */
  readonly phase: number;
  /** 0 = tower doorway band, 1 = left flank burrow, 2 = right flank burrow. */
  readonly burrow: 0 | 1 | 2;
}

export interface Level {
  /** 1..60 for the campaign, 0 for a generated daily. */
  readonly id: number;
  readonly world: 1 | 2 | 3 | 4;
  readonly boss: boolean;
  /** True when the Lantern Swap exists on this level. */
  readonly tint: boolean;
  readonly shield: boolean;
  readonly towerHits: number;
  /** Par time in ticks (before the Chronometer). */
  readonly par: number;
  readonly gates: readonly GateDef[];
  readonly barriers: readonly BarrierDef[];
  readonly waves: readonly WaveDef[];
  /** Tower HP percentages that trigger phase waves 1, 2, ... (descending). */
  readonly phases: readonly number[];
}

/** Everything a player can bring into a battle. All integers. */
export interface Loadout {
  /** Cannon tracks 0..10. */
  readonly fire: number;
  readonly hp: number;
  readonly crowd: number;
  readonly charge: number;
  /** Equipped champion 0..5 (0 = none). */
  readonly champion: number;
  /** Buildings 0..5. */
  readonly forge: number;
  readonly muster: number;
  readonly spire: number;
  readonly wall: number;
  readonly chrono: number;
  readonly beacon: number;
}

/** The per-tick input: aim 0..1023, plus two taps. */
export interface Input {
  readonly aimX: number;
  readonly fireChampion: boolean;
  /** Lantern Swap tap (optional; ignored on levels without tint). */
  readonly swap?: boolean;
}

/** Numbers derived from the loadout once, at battle creation. */
export interface Stats {
  /** Ticks between glims, in tenths of a tick (100 = one glim every 10 ticks). */
  readonly fireInterval: number;
  /** Extra fire accumulation in percent (Lantern Forge). */
  readonly fireBonus: number;
  readonly glimHp: number;
  readonly startCrowd: number;
  /** Charge gain multiplier in percent. */
  readonly chargeMul: number;
  readonly maxIntegrity: number;
  readonly parTicks: number;
  readonly champion: number;
}

/** A battle: plain JSON, structure-of-arrays, mutated in place by `step`. */
export interface Battle {
  level: Level;
  load: Loadout;
  stats: Stats;
  seed: number;
  rng: number;
  tick: number;
  status: number;
  endTick: number;
  /** Cannon: x in Q8, light tint, swap cooldown, fire accumulator (1/100 ticks). */
  cx: number;
  tint: number;
  swapCd: number;
  fireAcc: number;
  integrity: number;
  towerHp: number;
  towerMax: number;
  phase: number;
  charge: number;
  /** Champion: kind, position (Q8), hit points, ticks alive, scratch counter. */
  chKind: number;
  chX: number;
  chY: number;
  chHp: number;
  chT: number;
  chCd: number;
  kills: number;
  /** Final numbers, filled when the run ends. */
  survivors: number;
  stars: number;
  // glims
  gx: number[];
  gy: number[];
  gpy: number[];
  gvx: number[];
  gvy: number[];
  ghp: number[];
  gt: number[];
  gs: number[];
  gm: number[];
  // enemies
  ex: number[];
  ey: number[];
  evx: number[];
  ehp: number[];
  et: number[];
  ef: number[];
  ek: number[];
  // gate dynamic state (parallel to level.gates), barrier hp, wave progress
  gpool: number[];
  gidle: number[];
  gpar: number[];
  bhp: number[];
  wstart: number[];
  wdone: number[];
  /** Events of the last step as flat quadruples [type, a, b, c]; cleared at the start of each step. */
  events: number[];
}

/** Event types in `Battle.events`. */
export const EV_ENEMY_DIED = 1;
export const EV_GLIM_DIED = 2;
export const EV_GATE = 3;
export const EV_CHAMPION = 4;
export const EV_LEAK = 5;
export const EV_TOWER_HIT = 6;
export const EV_PHASE = 7;
export const EV_END = 8;
export const EV_QUAKE = 9;
export const EV_OVERLOAD = 10;

/** What a finished (or running) battle is worth. */
export interface BattleResult {
  readonly won: boolean;
  readonly stars: number;
  readonly ticks: number;
  readonly survivors: number;
  readonly integrity: number;
  readonly score: number;
  readonly coins: number;
}
