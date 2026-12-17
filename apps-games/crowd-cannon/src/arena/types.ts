import type { Battle } from "@web-games/crowd-cannon-core";

export interface ArenaConfig {
  /** World 1..4 picks the backdrop and the tower. */
  readonly world: number;
  /** Cannon skin 0..2. */
  readonly skin: number;
  readonly reducedMotion: boolean;
  readonly highContrast: boolean;
}

export const DEFAULT_ARENA_CONFIG: ArenaConfig = {
  world: 1,
  skin: 0,
  reducedMotion: false,
  highContrast: false,
};

/** What the renderer needs to draw one frame; it only reads the simulation state. */
export interface ArenaFrame {
  readonly battle: Battle;
  /** 0..1 progress between the previous tick and the current one. */
  readonly alpha: number;
  readonly prevCx: number;
  readonly prevChX: number;
  readonly prevChY: number;
  /** Wall time since the last frame, for particles. */
  readonly dtMs: number;
}

export interface ArenaHandle {
  readonly canvas: HTMLCanvasElement;
  /** Updates the look (world, skin, motion, contrast). */
  configure(config: Partial<ArenaConfig>): void;
  /** Builds the gates, barriers and tower of a new battle and clears every effect. */
  begin(battle: Battle): void;
  /** Feeds one tick's events (flat quadruples) to the effects. */
  events(events: readonly number[], battle: Battle): void;
  draw(frame: ArenaFrame): void;
  /** How many sprites and effects were drawn last frame (used by the perf overlay). */
  stats(): { readonly glims: number; readonly enemies: number; readonly effects: number };
  destroy(): void;
}

/** Mounts the arena into `host`. The real implementation is Pixi; tests inject a stub. */
export type MountArena = (host: HTMLElement, config: ArenaConfig) => Promise<ArenaHandle>;
