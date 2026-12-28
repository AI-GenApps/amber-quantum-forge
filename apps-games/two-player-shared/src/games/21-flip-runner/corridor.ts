import type { MatchMode, Size } from "@web-games/two-player-core";
import {
  BASE_SPEED,
  CORRIDOR_WIDTH,
  FLIP_TICKS,
  type FlipView,
  MAX_SPEED,
  POINTS_PER_METRE,
  RUNNER_LEN,
  SIGHT,
  type ViewZone,
  type Wall,
} from "@web-games/two-player-core/games/21-flip-runner";
import { sideName, sideSays } from "../../shell/seats";

/** The corridor is drawn in these units: 480 tall, the runner's back at y 440 and zones coming in from the top haze. */
export const VIEW_H = 480;
export const RUN_Y = VIEW_H - 40;
export const WALL_W = 24;
export const RUNNER_W = 20;
/** Spacing of the wall rivets, in distance points. */
export const RIVET_GAP = 44;
/** Steps the dust puff after a landing lasts (the core's recovery, 0.1 s). */
export const PUFF_TICKS = 6;

export interface CorridorFrame {
  /** Pixels per unit: the corridor always fills the seat's height. */
  readonly scale: number;
  /** Width of the drawing in units (at least the seat's width). */
  readonly width: number;
  /** Centre line of the corridor. */
  readonly cx: number;
  /** Inner edges of the two walls. */
  readonly inner: readonly [number, number];
}

/** Pixels kept under the corridor for the hint, so it never covers the runner. */
export const HINT_BAND = 36;

export const corridorFrame = ({ width, height }: Size): CorridorFrame => {
  const h = Math.max(1, height);
  const units = Math.max(CORRIDOR_WIDTH + 2 * WALL_W + 20, (Math.max(1, width) * VIEW_H) / h);
  const cx = units / 2;
  return {
    scale: h / VIEW_H,
    width: units,
    cx,
    inner: [cx - CORRIDOR_WIDTH / 2, cx + CORRIDOR_WIDTH / 2],
  };
};

/** Screen y of a distance, given where the seat's runner is: the runner's back sits at RUN_Y. */
export const yOf = (at: number, distance: number): number => RUN_Y - (at - distance);

/** Centre x of a runner clinging to a wall. */
export const clingX = (frame: CorridorFrame, wall: Wall): number =>
  wall === 0 ? frame.inner[0] + RUNNER_W / 2 + 1 : frame.inner[1] - RUNNER_W / 2 - 1;

/** Flight progress, 0 as the runner leaves a wall and 1 as it lands (`air` counts down from FLIP_TICKS). */
export const flightProgress = (air: number): number =>
  air <= 0 ? 1 : Math.max(0, Math.min(1, 1 - air / FLIP_TICKS));

/** Where the runner is across the corridor: on its wall, or on its way to it while airborne. */
export const runnerX = (frame: CorridorFrame, wall: Wall, air: number): number => {
  const to = clingX(frame, wall);
  if (air <= 0) return to;
  const from = clingX(frame, (1 - wall) as Wall);
  return from + (to - from) * flightProgress(air);
};

/** The unsafe zone the runner sits in on its wall, if it is out. */
const _zoneUnder = (view: FlipView): ViewZone | null =>
  view.zones.find(
    (zone) => zone.wall === view.wall && zone.ahead <= 0 && zone.end > view.distance - 1,
  ) ?? null;

/** Metres travelled, as the HUD and the core's own score count them. */
export const metres = (distance: number): number => Math.floor(distance / POINTS_PER_METRE);

/** 0 to 1 over the speed range of a run. */
export const speedShare = (speed: number): number =>
  Math.max(0, Math.min(1, (speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)));

export type FlipState = "open" | "won" | "lost" | "draw";

export const runState = (view: FlipView): FlipState => {
  if (view.result === null) return "open";
  if (view.result === "draw") return "draw";
  return view.result === view.you ? "won" : "lost";
};

/** Words under the metres: what this seat is doing right now. */
export const runLabel = (
  view: FlipView,
  countdown: boolean,
  isBot: boolean,
  mode: MatchMode,
): string => {
  const state = runState(view);
  if (state === "won") {
    const other = view.you === "p1" ? "p2" : "p1";
    return sideSays(mode, view.you, "outrun them", `outruns ${sideName(mode, other)}`);
  }
  if (state === "lost") return "Knocked out";
  if (state === "draw") return "Both out";
  if (!view.alive) return sideSays(mode, view.you, "are out", "is out");
  if (isBot) return "Bot runs here";
  return countdown || view.tick < 90 ? "Tap to flip walls" : "Tap anywhere";
};

/** Zones the drawing needs: nothing past what the core says is in sight. */
const _SIGHT_UNITS = SIGHT + RUNNER_LEN;
