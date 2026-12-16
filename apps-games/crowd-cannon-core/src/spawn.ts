import {
  CANNON_MAX_X,
  CANNON_MIN_X,
  ENEMY_HP,
  FIXED_ONE,
  MAX_ENEMY_UNITS,
  SPAWN_Y,
} from "./constants";
import { draw } from "./rng";
import type { Battle } from "./types";

/** Spawns the units of every wave that is due this tick (at most the enemy cap, rest waits). */
export const spawnWaves = (b: Battle): void => {
  const waves = b.level.waves;
  for (let w = 0; w < waves.length; w += 1) {
    const start = b.wstart[w] as number;
    if (start < 0) continue;
    const wave = waves[w];
    if (wave === undefined) continue;
    while (
      (b.wdone[w] as number) < wave.count &&
      b.tick >= start + (b.wdone[w] as number) * wave.spacing &&
      b.ex.length < MAX_ENEMY_UNITS
    ) {
      let x: number;
      let y = SPAWN_Y * FIXED_ONE;
      if (wave.burrow === 0) {
        x = (wave.x0 + draw(b, wave.x1 - wave.x0 + 1)) * FIXED_ONE;
      } else {
        x = (wave.burrow === 1 ? CANNON_MIN_X : CANNON_MAX_X) * FIXED_ONE;
        y = (600 + draw(b, 301)) * FIXED_ONE;
      }
      const vx = (draw(b, 5) - 2) * 64;
      b.ex.push(x);
      b.ey.push(y);
      b.evx.push(vx);
      b.ehp.push(ENEMY_HP[wave.type] as number);
      b.et.push(wave.type);
      b.ef.push(0);
      b.ek.push(0);
      b.wdone[w] = (b.wdone[w] as number) + 1;
    }
  }
};

/** Starts the waves that wait for phase `phase` (their `at` counts from the next tick). */
export const startPhaseWaves = (b: Battle, phase: number): void => {
  const waves = b.level.waves;
  for (let w = 0; w < waves.length; w += 1) {
    const wave = waves[w];
    if (wave !== undefined && wave.phase === phase) b.wstart[w] = b.tick + 1 + wave.at;
  }
};
