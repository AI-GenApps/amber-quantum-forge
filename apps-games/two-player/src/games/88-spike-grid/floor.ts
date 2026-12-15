import type { Size } from "@web-games/two-player-core";
import {
  HOP_STEPS,
  type HopperView,
  type Line,
  SIZE,
  THRUST_STEPS,
  type Tile,
  type WaveView,
} from "@web-games/two-player-core/games/88-spike-grid";

export const SEAT_COLOUR = { p1: "#ff6b57", p2: "#4f9dff" } as const;

/** Margin around the floor, in tiles: the frame, and the room the spike bars slide in from. */
export const MARGIN = 0.8;
export const VIEW = SIZE + 2 * MARGIN;
/** The warning lasts at most this many steps; the tint ramps over it. */
export const TELEGRAPH_MAX = 60;

export interface FloorFrame {
  readonly viewBox: string;
  /** Pixels per tile. */
  readonly tile: number;
}

/** The floor fits the seat's region as a square, centred, with the frame and bars around it. */
export const frameFor = ({ width, height }: Size): FloorFrame => ({
  viewBox: `${-MARGIN} ${-MARGIN} ${VIEW} ${VIEW}`,
  tile: Math.max(1, Math.min(width, height) / VIEW),
});

export const hasTile = (tiles: readonly Tile[], tile: Tile): boolean =>
  tiles.some((other) => other.col === tile.col && other.row === tile.row);

/** Tiles a line's spikes reach, in order from its origin, stopping at the first stone. */
export const reachOf = (line: Line, stones: readonly Tile[]): readonly Tile[] => {
  const reached: Tile[] = [];
  for (let i = 0; i < SIZE; i += 1) {
    const at = line.from === "start" ? i : SIZE - 1 - i;
    const tile = line.axis === "row" ? { col: at, row: line.index } : { col: line.index, row: at };
    if (hasTile(stones, tile)) break;
    reached.push(tile);
  }
  return reached;
};

/** How many tiles of its reach a line's spikes have covered: none in the warning, all while held. */
export const coveredCount = (phase: WaveView["phase"], left: number, reach: number): number => {
  if (phase === "telegraph") return 0;
  if (phase === "hold") return reach;
  const into = THRUST_STEPS - left + 1;
  return Math.min(reach, Math.floor((into * SIZE) / THRUST_STEPS));
};

export interface LinePlace {
  /** Where the line's origin edge sits and how far to turn a strip drawn along +x. */
  readonly x: number;
  readonly y: number;
  readonly turn: number;
}

/** The origin of a line's strip in floor units, and its turn (degrees), for an SVG transform. */
export const placeOf = (line: Line): LinePlace => {
  const mid = line.index + 0.5;
  if (line.axis === "row") {
    return line.from === "start" ? { x: 0, y: mid, turn: 0 } : { x: SIZE, y: mid, turn: 180 };
  }
  return line.from === "start" ? { x: mid, y: 0, turn: 90 } : { x: mid, y: SIZE, turn: -90 };
};

/** A spike strip drawn along +x from the origin edge: a bar, teeth up and down, a pointed tip. */
export const stripPath = (length: number): string => {
  const half = 0.15;
  const teeth: string[] = [];
  const count = Math.max(1, Math.round(length * 4));
  for (let i = 0; i < count; i += 1) {
    const u = (i + 0.5) * (length / count);
    const reach = 0.3;
    teeth.push(
      `M${(u - 0.1).toFixed(3)} ${half}L${u.toFixed(3)} ${half + reach}L${(u + 0.1).toFixed(3)} ${half}Z`,
      `M${(u - 0.1).toFixed(3)} ${-half}L${u.toFixed(3)} ${-half - reach}L${(u + 0.1).toFixed(3)} ${-half}Z`,
    );
  }
  teeth.push(
    `M${length.toFixed(3)} ${-half}L${(length + 0.32).toFixed(3)} 0L${length.toFixed(3)} ${half}Z`,
  );
  return teeth.join("");
};

export interface HopperPlace {
  readonly x: number;
  readonly y: number;
  /** 0 on the start tile, 1 on landing; 0 when not hopping. */
  readonly progress: number;
}

/** Centre of a hopper in floor units; mid-hop it slides from its tile to the one it lands on. */
export const hopperPlace = (hopper: HopperView): HopperPlace => {
  const from = { x: hopper.col + 0.5, y: hopper.row + 0.5 };
  if (!hopper.hop) return { ...from, progress: 0 };
  const progress = Math.min(1, Math.max(0, (HOP_STEPS - hopper.hop.left) / HOP_STEPS));
  return {
    x: from.x + (hopper.hop.col - hopper.col) * progress,
    y: from.y + (hopper.hop.row - hopper.row) * progress,
    progress,
  };
};

/** True when a hopper stands, or is landing, on a tile the spikes have reached. */
export const isStruck = (hopper: HopperView, waves: readonly WaveView[]): boolean =>
  waves.some(
    (wave) =>
      hasTile(wave.lethal, hopper) || (hopper.hop !== null && hasTile(wave.lethal, hopper.hop)),
  );

/** The warning's strength, 0 just shown to 1 when the spikes are about to thrust. */
export const warningLevel = (left: number): number =>
  Math.min(1, Math.max(0, 1 - left / TELEGRAPH_MAX));

/** The tiles of the waves still in their warning, and so safe to tint, without repeats. */
export const dangerTiles = (waves: readonly WaveView[]): readonly Tile[] => {
  const seen: Tile[] = [];
  for (const wave of waves) {
    if (wave.phase !== "telegraph") continue;
    for (const tile of wave.danger) if (!hasTile(seen, tile)) seen.push(tile);
  }
  return seen;
};

export type SwipeDir = "left" | "right" | "up" | "down";

export const SWIPE_MIN = 20;

/** Dominant axis wins; a tie goes to the horizontal. */
export const dirOf = (dx: number, dy: number): SwipeDir =>
  Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
