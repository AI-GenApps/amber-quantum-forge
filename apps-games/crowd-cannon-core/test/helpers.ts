import { createBattle } from "../src/battle";
import { CHARGE_MAX } from "../src/constants";
import { EMPTY_LOADOUT } from "../src/loadout";
import { step } from "../src/step";
import type { Battle, GateDef, Input, Level, Loadout, WaveDef } from "../src/types";

export const IDLE: Input = { aimX: 512, fireChampion: false, swap: false };

const FAR_WAVE: WaveDef = {
  at: 9000,
  type: 0,
  count: 1,
  spacing: 0,
  x0: 500,
  x1: 500,
  phase: 0,
  burrow: 0,
};

/** A small level for unit tests: nothing happens unless the test makes it. */
export const makeLevel = (over: Partial<Level> = {}): Level => ({
  id: 0,
  world: 1,
  boss: false,
  tint: true,
  shield: false,
  towerHits: 1000,
  par: 3600,
  gates: [],
  barriers: [],
  waves: [FAR_WAVE],
  phases: [],
  ...over,
});

export const gateAt = (over: Partial<GateDef>): GateDef => ({
  kind: 0,
  n: 2,
  y: 1000,
  x0: 300,
  x1: 700,
  tint: -1,
  amp: 0,
  period: 0,
  phase: 0,
  ...over,
});

/** A battle with no glims and no cannon fire noise (the cannon never fires in the first ticks). */
export const emptyBattle = (level: Level = makeLevel(), load: Partial<Loadout> = {}): Battle => {
  const b = createBattle(level, { ...EMPTY_LOADOUT, ...load }, 1);
  for (const key of ["gx", "gy", "gpy", "gvx", "gvy", "ghp", "gt", "gs", "gm"] as const)
    b[key].length = 0;
  b.fireAcc = -1_000_000; // the cannon stays quiet unless a test wants it
  return b;
};

/** Adds a glim moving up at 5 units a tick; y in arena units. */
export const addGlim = (b: Battle, x: number, y: number, tint = 0, hp = 10): void => {
  b.gx.push(x * 256);
  b.gy.push(y * 256);
  b.gpy.push(y * 256);
  b.gvx.push(0);
  b.gvy.push(-1280);
  b.ghp.push(hp);
  b.gt.push(tint);
  b.gs.push(0);
  b.gm.push(0);
};

/** Adds an enemy of `type` at (x, y) arena units. */
export const addEnemy = (b: Battle, type: number, x: number, y: number, hp?: number): void => {
  b.ex.push(x * 256);
  b.ey.push(y * 256);
  b.evx.push(0);
  b.ehp.push(hp ?? [10, 10, 80, 200][type] ?? 10);
  b.et.push(type);
  b.ef.push(0);
  b.ek.push(0);
};

export const run = (b: Battle, ticks: number, input: Input = IDLE): Battle => {
  for (let i = 0; i < ticks; i += 1) step(b, input);
  return b;
};

export const fullCharge = (b: Battle): void => {
  b.charge = CHARGE_MAX;
};
