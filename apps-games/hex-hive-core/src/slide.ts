import { type Direction, LINES } from "./board";
import { MAX_TIER } from "./tiers";

export interface LineSlide {
  /** The line after the slide (index 0 is the front). */
  readonly values: readonly number[];
  /** `sources[k]`: positions in the input line that became output tile k (one, or two when merged). */
  readonly sources: readonly (readonly number[])[];
  /** Points of the merges: `2 ** newTier` each. */
  readonly gain: number;
}

/**
 * Slides one line towards its front (index 0). Tiles pack against the front; neighbouring equal
 * tiles merge once, starting from the front, so three equal tiles give one merged tile at the front
 * and the third behind it. A tile made by a merge never merges again in the same slide.
 */
export const slideLine = (line: readonly number[]): LineSlide => {
  const values: number[] = [];
  const sources: number[][] = [];
  let gain = 0;
  let mergeable = false;
  line.forEach((tier, position) => {
    if (tier === 0) return;
    const last = values.length - 1;
    if (mergeable && values[last] === tier && tier < MAX_TIER) {
      values[last] = tier + 1;
      sources[last]?.push(position);
      gain += 2 ** (tier + 1);
      mergeable = false;
    } else {
      values.push(tier);
      sources.push([position]);
      mergeable = true;
    }
  });
  while (values.length < line.length) values.push(0);
  return { values, sources, gain };
};

export interface TileMove {
  readonly from: number;
  readonly to: number;
  readonly tier: number;
}

export interface TileMerge {
  /** The two cells that merged, nearest the front first. */
  readonly from: readonly [number, number];
  readonly to: number;
  /** Tier of the new tile. */
  readonly tier: number;
  readonly gain: number;
}

export interface BoardSlide {
  readonly cells: number[];
  /** True when any tile moved or merged; a slide that changes nothing is not a legal move. */
  readonly changed: boolean;
  /** Tiles that slid without merging. */
  readonly moves: readonly TileMove[];
  readonly merges: readonly TileMerge[];
  readonly gain: number;
}

/** Slides the whole board in a direction. Pure: `cells` is not modified. */
export const slideBoard = (cells: readonly number[], direction: Direction): BoardSlide => {
  const next = new Array<number>(cells.length).fill(0);
  const moves: TileMove[] = [];
  const merges: TileMerge[] = [];
  let gain = 0;
  for (const cellsOfLine of LINES[direction] ?? []) {
    const slid = slideLine(cellsOfLine.map((cell) => cells[cell] ?? 0));
    gain += slid.gain;
    slid.sources.forEach((from, k) => {
      const to = cellsOfLine[k] as number;
      const tier = slid.values[k] as number;
      next[to] = tier;
      const [first, second] = from.map((position) => cellsOfLine[position] as number) as [
        number,
        number | undefined,
      ];
      if (second !== undefined) {
        merges.push({ from: [first, second], to, tier, gain: 2 ** tier });
      } else if (first !== to) {
        moves.push({ from: first, to, tier });
      }
    });
  }
  return { cells: next, changed: moves.length > 0 || merges.length > 0, moves, merges, gain };
};
