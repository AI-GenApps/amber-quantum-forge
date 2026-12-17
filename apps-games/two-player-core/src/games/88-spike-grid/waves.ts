import type { Rng } from "@web-games/kit";
import {
  FAIR_ATTEMPTS,
  HOLD_STEPS,
  LATE_AT,
  LATE_TELEGRAPH,
  LATE_WAVE_EVERY,
  SIZE,
  TELEGRAPH,
  THRUST_STEPS,
  WAVE_EVERY,
} from "./constants";
import { hasTile, inGrid, neighbours } from "./floor";
import type { Hopper, Line, Tile, Wave, WavePhase } from "./types";

/** Tiles a line's spikes reach, in order from its origin, stopping at the first stone. */
export const reachOf = (line: Line, stones: readonly Tile[]): readonly Tile[] => {
  const order = Array.from({ length: SIZE }, (_, i) => (line.from === "start" ? i : SIZE - 1 - i));
  const reached: Tile[] = [];
  for (const at of order) {
    const tile = line.axis === "row" ? { col: at, row: line.index } : { col: line.index, row: at };
    if (hasTile(stones, tile)) break;
    reached.push(tile);
  }
  return reached;
};

const rollLine = (rng: Rng): Line => ({
  axis: rng.pick(["row", "col"] as const),
  index: rng.int(SIZE),
  from: rng.pick(["start", "end"] as const),
});

const sameLineSlot = (a: Line, b: Line): boolean => a.axis === b.axis && a.index === b.index;

/** `count` different lines (no two on the same row or column). */
export const rollLines = (count: number, rng: Rng): readonly Line[] => {
  const lines: Line[] = [];
  while (lines.length < count) {
    const line = rollLine(rng);
    if (!lines.some((other) => sameLineSlot(other, line))) lines.push(line);
  }
  return lines;
};

/** Where a hopper ends up after its hop; its own tile when it is not hopping. */
const settledTile = (hopper: Hopper): Tile => hopper.hop ?? hopper;

/** True when the hopper has a tile within one hop (its own included) that no line reaches. */
export const hasEscape = (
  hopper: Hopper,
  reach: readonly (readonly Tile[])[],
  stones: readonly Tile[],
): boolean => {
  const here = settledTile(hopper);
  const danger = reach.flat();
  return [here, ...neighbours(here)].some(
    (tile) => inGrid(tile) && !hasTile(stones, tile) && !hasTile(danger, tile),
  );
};

export interface WaveSetting {
  readonly interval: number;
  readonly telegraph: number;
  readonly lines: number;
}

/** Waves speed up after 20 s: shorter gaps, a shorter warning and two lines. */
export const settingAt = (tick: number): WaveSetting =>
  tick < LATE_AT
    ? { interval: WAVE_EVERY, telegraph: TELEGRAPH, lines: 1 }
    : { interval: LATE_WAVE_EVERY, telegraph: LATE_TELEGRAPH, lines: 2 };

/**
 * Picks the lines of a wave. A roll is rerolled (up to 5 times) when either seat would have no safe
 * tile within one hop when the telegraph ends; then the wave drops to one line, and to nothing when
 * even single lines are unfair.
 */
export const rollWave = (
  id: number,
  tick: number,
  stones: readonly Tile[],
  hoppers: readonly [Hopper, Hopper],
  rng: Rng,
): Wave | null => {
  const setting = settingAt(tick);
  const attempts = [
    ...Array.from({ length: FAIR_ATTEMPTS }, () => setting.lines),
    ...Array.from({ length: FAIR_ATTEMPTS }, () => 1),
  ];
  for (const count of attempts) {
    const lines = rollLines(count, rng);
    const reach = lines.map((line) => reachOf(line, stones));
    if (hoppers.every((hopper) => hasEscape(hopper, reach, stones))) {
      return { id, start: tick, telegraph: setting.telegraph, lines, reach };
    }
  }
  return null;
};

/** The phase of a wave at `tick`, the steps left in it, or null once the spikes have retracted. */
export const phaseOf = (wave: Wave, tick: number): { phase: WavePhase; left: number } | null => {
  const elapsed = tick - wave.start;
  if (elapsed < wave.telegraph) return { phase: "telegraph", left: wave.telegraph - elapsed };
  const thrusting = elapsed - wave.telegraph;
  if (thrusting < THRUST_STEPS) return { phase: "thrust", left: THRUST_STEPS - thrusting };
  const holding = thrusting - THRUST_STEPS;
  return holding < HOLD_STEPS ? { phase: "hold", left: HOLD_STEPS - holding } : null;
};

/** Tiles the spikes have reached at `tick`: they sweep from the origin during the thrust, then hold. */
export const lethalTiles = (wave: Wave, tick: number): readonly Tile[] => {
  const state = phaseOf(wave, tick);
  if (state === null || state.phase === "telegraph") return [];
  if (state.phase === "hold") return wave.reach.flat();
  const into = THRUST_STEPS - state.left + 1;
  const count = Math.floor((into * SIZE) / THRUST_STEPS);
  return wave.reach.flatMap((tiles) => tiles.slice(0, count));
};

/** A hopper is hit when its tile, or either tile of a hop in flight, is under a spike. */
export const isHit = (hopper: Hopper, lethal: readonly Tile[]): boolean =>
  hasTile(lethal, hopper) || (hopper.hop !== null && hasTile(lethal, hopper.hop));
