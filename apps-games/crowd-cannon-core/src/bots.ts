import { createBattle } from "./battle";
import { AIM_MAX, CHARGE_MAX, PLAYING } from "./constants";
import { step } from "./step";
import type { Battle, Input, Level, Loadout } from "./types";

export type BotKind = "sweep" | "idle";

/** Ticks of one full sweep (left to right and back). */
export const SWEEP_PERIOD = 480;
/** The Lantern Swap tap period of the sweeping bot (ticks). */
export const SWAP_PERIOD = 150;
/** Like the real client the bots read the game 20 times a second and hold the aim in between. */
export const SAMPLE_TICKS = 3;

/** An integer triangle wave 0..AIM_MAX with the given period. */
export const triangle = (tick: number, period: number): number => {
  const m = tick % period;
  const d = m < period / 2 ? m : period - m;
  return Math.floor((d * 2 * AIM_MAX) / period);
};

/** Enemies below this y (Q8) are close enough for the sweeping bot to stop sweeping and defend. */
const DEFEND_Y = 600 * 256;

/** The aim of the enemy closest to the cannon line once it is in the defend zone (else null). */
const defendAim = (b: Battle): number | null => {
  let best = -1;
  for (let j = 0; j < b.ex.length; j += 1) {
    if ((b.ehp[j] as number) > 0 && (b.ey[j] as number) >= DEFEND_Y) {
      if (best < 0 || (b.ey[j] as number) > (b.ey[best] as number)) best = j;
    }
  }
  if (best < 0) return null;
  const units = Math.floor((b.ex[best] as number) / 256);
  return Math.max(0, Math.min(AIM_MAX, Math.floor(((units - 60) * AIM_MAX) / 880)));
};

/**
 * The scripted players used by `verify:levels` and the tests (a fresh one per battle).
 * - `sweep`: slides across the whole arena and back (turning to the enemy nearest the cannon line
 *   once one gets close), taps Lantern Swap on a timer and calls the champion the moment the meter
 *   is full.
 * - `idle`: never moves, never swaps, never calls a champion (proves the player matters).
 * Both read the game every {@link SAMPLE_TICKS} ticks, hold the aim in between and tap only on the
 * first tick of a window, so the recorded input log is exactly what they played.
 */
export const createBot = (kind: BotKind): ((b: Battle) => Input) => {
  let held = 512;
  return (b) => {
    if (kind === "idle") return { aimX: 512, fireChampion: false, swap: false };
    if (b.tick % SAMPLE_TICKS !== 0) return { aimX: held, fireChampion: false, swap: false };
    held = defendAim(b) ?? triangle(b.tick, SWEEP_PERIOD);
    return {
      aimX: held,
      fireChampion: b.charge >= CHARGE_MAX,
      swap: b.level.tint && b.tick % SWAP_PERIOD === SWAP_PERIOD - SAMPLE_TICKS,
    };
  };
};

/** Plays a whole battle with a bot and returns the final state. */
export const playBot = (level: Level, loadout: Loadout, seed: number, kind: BotKind): Battle => {
  const b = createBattle(level, loadout, seed);
  const bot = createBot(kind);
  while (b.status === PLAYING) step(b, bot(b));
  return b;
};
