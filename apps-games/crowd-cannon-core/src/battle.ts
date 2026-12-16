import {
  ARENA_WIDTH,
  BARRIER_HP,
  CANNON_START_X,
  CANNON_Y,
  CHARGE_MAX,
  FIXED_ONE,
  GATE_ADD,
  GATE_SUB,
  MAX_FRIENDLY_UNITS,
  PLAYING,
} from "./constants";
import { isLoadout, statsOf } from "./loadout";
import { rngStart } from "./rng";
import type { Battle, Level, Loadout } from "./types";

/** Appends one glim (all parallel arrays). The caller checks the cap. */
export const pushGlim = (
  b: Battle,
  x: number,
  y: number,
  py: number,
  vx: number,
  vy: number,
  hp: number,
  tint: number,
  mask: number,
): void => {
  b.gx.push(x);
  b.gy.push(y);
  b.gpy.push(py);
  b.gvx.push(vx);
  b.gvy.push(vy);
  b.ghp.push(hp);
  b.gt.push(tint);
  b.gs.push(0);
  b.gm.push(mask);
};

/**
 * Creates a battle: the level, a loadout and a seed fully determine every later tick. The state is
 * plain JSON (arrays of integers), `step` advances it in place.
 */
export const createBattle = (level: Level, loadout: Loadout, seed: number): Battle => {
  if (!isLoadout(loadout)) throw new RangeError("invalid loadout");
  const stats = statsOf(loadout, level.par);
  const towerMax = level.towerHits * 10;
  const b: Battle = {
    level,
    load: loadout,
    stats,
    seed: seed >>> 0,
    rng: rngStart(seed),
    tick: 0,
    status: PLAYING,
    endTick: 0,
    cx: CANNON_START_X * FIXED_ONE,
    tint: 0,
    swapCd: 0,
    fireAcc: 0,
    integrity: stats.maxIntegrity,
    towerHp: towerMax,
    towerMax,
    phase: 0,
    charge: Math.min(CHARGE_MAX, 4000 * loadout.beacon),
    chKind: 0,
    chX: 0,
    chY: 0,
    chHp: 0,
    chT: 0,
    chCd: 0,
    kills: 0,
    survivors: 0,
    stars: 0,
    gx: [],
    gy: [],
    gpy: [],
    gvx: [],
    gvy: [],
    ghp: [],
    gt: [],
    gs: [],
    gm: [],
    ex: [],
    ey: [],
    evx: [],
    ehp: [],
    et: [],
    ef: [],
    ek: [],
    gpool: level.gates.map((g) => (g.kind === GATE_ADD || g.kind === GATE_SUB ? g.n : 0)),
    gidle: level.gates.map(() => 0),
    gpar: level.gates.map(() => 0),
    bhp: level.barriers.map(() => BARRIER_HP),
    wstart: level.waves.map((w) => (w.phase === 0 ? w.at : -1)),
    wdone: level.waves.map(() => 0),
    events: [],
  };
  // The starting crowd: two rows above the cannon, half warm and half cool on tinted levels.
  const n = Math.min(stats.startCrowd, MAX_FRIENDLY_UNITS);
  const cols = Math.ceil(n / 2);
  for (let i = 0; i < n; i += 1) {
    const col = i >> 1;
    const x = b.cx + (2 * col - (cols - 1)) * 11 * FIXED_ONE;
    const y = (CANNON_Y - 60 - (i & 1) * 30) * FIXED_ONE;
    const tint = level.tint && i >= n / 2 ? 1 : 0;
    const clamped = Math.max(20 * FIXED_ONE, Math.min((ARENA_WIDTH - 20) * FIXED_ONE, x));
    pushGlim(b, clamped, y, y, 0, -1280, stats.glimHp, tint, 0);
  }
  return b;
};

/** A deep copy (the state is plain data), for snapshots and for pure wrappers around `step`. */
export const cloneBattle = (b: Battle): Battle => JSON.parse(JSON.stringify(b)) as Battle;

const SCALARS = [
  "rng",
  "tick",
  "status",
  "endTick",
  "cx",
  "tint",
  "swapCd",
  "fireAcc",
  "integrity",
  "towerHp",
  "phase",
  "charge",
  "chKind",
  "chX",
  "chY",
  "chHp",
  "chT",
  "chCd",
  "kills",
  "survivors",
  "stars",
] as const;
const ARRAYS = [
  "gx",
  "gy",
  "gpy",
  "gvx",
  "gvy",
  "ghp",
  "gt",
  "gs",
  "gm",
  "ex",
  "ey",
  "evx",
  "ehp",
  "et",
  "ef",
  "ek",
  "gpool",
  "gidle",
  "gpar",
  "bhp",
  "wstart",
  "wdone",
] as const;

/**
 * A 64-bit digest (16 hex characters) of every dynamic number of the battle (events excluded),
 * the level id and the loadout. Two runs with the same inputs have the same hash.
 */
export const hashBattle = (b: Battle): string => {
  let h1 = 0x811c9dc5;
  let h2 = 0x9747b28c;
  const mix = (v: number): void => {
    const lo = v | 0;
    const hi = Math.floor(v / 4294967296) | 0;
    h1 = Math.imul(h1 ^ lo, 0x01000193);
    h1 = Math.imul(h1 ^ hi, 0x01000193);
    h2 = Math.imul(h2 + lo, 0x85ebca6b) ^ (h2 >>> 13);
    h2 = Math.imul(h2 + hi, 0xc2b2ae35) ^ (h2 >>> 15);
  };
  mix(b.level.id);
  mix(b.seed);
  for (const key of Object.keys(b.load).sort()) mix(b.load[key as keyof Loadout]);
  for (const key of SCALARS) mix(b[key]);
  for (const key of ARRAYS) {
    const array = b[key];
    mix(array.length);
    for (let i = 0; i < array.length; i += 1) mix(array[i] as number);
  }
  const hex = (v: number): string => (v >>> 0).toString(16).padStart(8, "0");
  return hex(h1) + hex(h2);
};

/** Live glims and enemies (the renderer's pool sizes never exceed the caps). */
export const liveGlims = (b: Battle): number => {
  let n = 0;
  for (let i = 0; i < b.ghp.length; i += 1) if ((b.ghp[i] as number) > 0) n += 1;
  return n;
};
