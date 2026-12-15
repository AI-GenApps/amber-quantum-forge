import { ARENA_HEIGHT, ARENA_WIDTH } from "@web-games/crowd-cannon-core";

export interface ArenaLayout {
  /** Screen pixels per arena unit. */
  readonly scale: number;
  /** Screen position of the arena origin (top-left), so the arena is centred and letterboxed. */
  readonly offsetX: number;
  readonly offsetY: number;
}

/** Fits the whole arena inside a screen rectangle, keeping its aspect ratio. */
export const fitArena = (width: number, height: number): ArenaLayout => {
  const scale = Math.min(width / ARENA_WIDTH, height / ARENA_HEIGHT);
  return {
    scale,
    offsetX: (width - ARENA_WIDTH * scale) / 2,
    offsetY: (height - ARENA_HEIGHT * scale) / 2,
  };
};
