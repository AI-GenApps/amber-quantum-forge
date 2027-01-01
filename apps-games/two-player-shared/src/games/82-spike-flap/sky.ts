import type { MatchMode, Size } from "@web-games/two-player-core";
import {
  BASE_SPIKE,
  SKY_HEIGHT,
  type SpikeView,
  type Wave,
  type WaveSide,
  waveDepth,
} from "@web-games/two-player-core/games/82-spike-flap";
import { sideText } from "../../shell/seats";
import { text } from "./messages";

/** Steps a wave telegraphs before its spikes move: read off the core's own depth curve, not copied. */
export const TELEGRAPH_TICKS: number = (() => {
  const probe: Wave = { id: 0, side: "top", depth: BASE_SPIKE * 4, start: 0 };
  let age = 0;
  while (waveDepth(probe, age) <= BASE_SPIKE) age += 1;
  return age;
})();

/** Width of one spike tooth in sky units and the most a tooth sticks out of its strip. */
const TOOTH = 22;
const TOOTH_HEIGHT = 18;
/** Steps a wing stays up after a flap, and the steps a hit bird's feathers fly. */
export const FLICK_TICKS = 9;
export const FEATHER_TICKS = 50;

export interface SkyFrame {
  /** Pixels per sky unit: the sky always fills the seat's height. */
  readonly scale: number;
  /** Width of the sky in sky units (at least the seat's width). */
  readonly width: number;
}

/**
 * The sky is 320 units tall and fills the seat's height, so the spike depths read the same on every
 * phone; the width follows the seat. The bird sits at a fixed x, so a wide or narrow seat only
 * shows more or less empty sky to its right.
 */
export const skyFrame = ({ width, height }: Size): SkyFrame => {
  const h = Math.max(1, height);
  return { scale: h / SKY_HEIGHT, width: (Math.max(1, width) * SKY_HEIGHT) / h };
};

export interface Telegraph {
  /** Depth the wave is about to reach. */
  readonly depth: number;
  /** 0 as the telegraph starts to 1 as the spikes are about to move. */
  readonly progress: number;
}

/** The warning on one side: the running telegraph with the deepest planned wave, or null. */
export const telegraphOn = (
  waves: readonly Wave[],
  side: WaveSide,
  tick: number,
): Telegraph | null => {
  let best: Telegraph | null = null;
  for (const wave of waves) {
    const age = tick - wave.start;
    if (wave.side !== side || age < 0 || age >= TELEGRAPH_TICKS) continue;
    if (!best || wave.depth > best.depth)
      best = { depth: wave.depth, progress: age / TELEGRAPH_TICKS };
  }
  return best;
};

/** The zigzag of one spike strip as points, tips at `depth`, hanging from the top edge. */
export const zigzag = (width: number, depth: number, shake: number): string => {
  const height = Math.min(TOOTH_HEIGHT, depth);
  const valley = depth - height;
  const points: string[] = [`0,${valley}`];
  for (let x = 0; x < width + TOOTH; x += TOOTH) {
    points.push(`${x + TOOTH / 2 + shake},${depth}`, `${x + TOOTH},${valley}`);
  }
  return points.join(" ");
};

/** The filled strip: the zigzag closed along the top edge. */
export const stripPath = (width: number, depth: number, shake: number): string => {
  const zig = zigzag(width, depth, shake);
  return `M0,0 L${zig.replaceAll(" ", " L")} L${width + TOOTH},0 Z`;
};

export type SkyState = "open" | "won" | "lost" | "draw";

export const skyState = (view: SpikeView): SkyState => {
  if (view.result === null) return "open";
  if (view.result === "draw") return "draw";
  return view.result === view.you ? "won" : "lost";
};

/** Words under the score: what this seat is doing right now. */
export const skyLabel = (
  view: SpikeView,
  countdown: boolean,
  isBot: boolean,
  mode: MatchMode = "friend",
): string => {
  const state = skyState(view);
  if (state === "won") return sideText(mode, view.you, text.youOutlast, text.outlasts);
  if (state === "lost") return text.outOfSky;
  if (state === "draw") return text.bothOut;
  if (!view.alive) return sideText(mode, view.you, text.youOut, text.isOut);
  if (isBot) return text.botFlies;
  return countdown ? text.flap : text.anywhere;
};

/** Seconds a seat has survived, one decimal. */
export const seconds = (ticks: number): string => (ticks / 60).toFixed(1);
