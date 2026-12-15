import {
  type Battle,
  createBattle,
  EMPTY_LOADOUT,
  GATE_MUL,
  type GateDef,
  type Level,
  MURKLING,
  type WaveDef,
} from "@web-games/crowd-cannon-core";

const gate = (y: number, x0: number, x1: number): GateDef => ({
  kind: GATE_MUL,
  n: 4,
  y,
  x0,
  x1,
  tint: -1,
  amp: 0,
  period: 0,
  phase: 0,
});

/** A level built to keep ~400 glims and ~200 enemies on screen: wide x4 gates and an endless wave. */
export const STRESS_LEVEL: Level = {
  id: 0,
  world: 4,
  boss: false,
  tint: false,
  shield: false,
  towerHits: 100_000,
  par: 7200,
  gates: [gate(1250, 0, 500), gate(1250, 500, 1000), gate(1050, 0, 500), gate(1050, 500, 1000)],
  barriers: [],
  waves: [
    {
      at: 0,
      type: MURKLING,
      count: 5000,
      spacing: 3,
      x0: 60,
      x1: 940,
      phase: 0,
      burrow: 0,
    } satisfies WaveDef,
  ],
  phases: [],
};

/** The loadout with every track maxed so the stream is as dense as the game allows. */
export const STRESS_LOADOUT = { ...EMPTY_LOADOUT, fire: 10, hp: 10, crowd: 10, charge: 10 };

export const createStressBattle = (): Battle => createBattle(STRESS_LEVEL, STRESS_LOADOUT, 4242);

/**
 * Keeps the stress battle going: enemies and the tower never die and the cannon never breaks, so
 * the field stays full. Only the dev stress level calls this (before every tick); it makes the run
 * non-replayable on purpose.
 */
export const keepStressing = (b: Battle): void => {
  b.integrity = 1_000_000;
  b.towerHp = b.towerMax;
  for (let j = 0; j < b.ehp.length; j += 1) b.ehp[j] = 1_000_000;
};
