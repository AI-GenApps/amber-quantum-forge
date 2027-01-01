import type { MatchMode } from "@web-games/two-player-core";
import type { RoadView } from "@web-games/two-player-core/games/91-road-dodge";
import { sideText } from "../../shell/seats";
import { playText } from "../messages/play";
import { text } from "./messages";

/** Logical drawing space of one road (the view scales it to the region). */
export const STAGE = { width: 390, height: 380 } as const;
export const LANE_W = 80;
export const ROAD_LEFT = (STAGE.width - 3 * LANE_W) / 2;
export const ROAD_RIGHT = ROAD_LEFT + 3 * LANE_W;
/** The car's centre. The rows reach it from the top of the stage. */
export const CAR_Y = 296;
export const CAR = { w: 38, h: 62 } as const;
/** Steps ahead that the view shows rows (the core's 1.5 s horizon). */
export const HORIZON = 90;
export const ROW_H = 34;
const TOP_Y = 24;
/** Pixels of scenery scroll per pt of road. */
const SCROLL_PER_PT = 0.55;

export const laneX = (lane: number): number => ROAD_LEFT + LANE_W * (lane + 0.5);

/** The screen position of a row that reaches the car in `ticks` steps (centre of the row). */
export const rowY = (ticks: number): number => CAR_Y - (ticks / HORIZON) * (CAR_Y - TOP_Y);

/** A tap on the left half of the seat steers left, on the right half steers right. */
export const steerDir = (x: number, width: number): -1 | 1 => (x < width / 2 ? -1 : 1);

export type Obstacle = "barrels" | "barrier";

/** Which kind of obstacle fills a blocked lane: fixed by the row and lane so it does not flicker. */
export const obstacleAt = (rowId: number, lane: number): Obstacle =>
  (rowId * 3 + lane) % 2 === 0 ? "barrels" : "barrier";

export const blockedLanes = (mask: number): number[] =>
  [0, 1, 2].filter((lane) => (mask & (1 << lane)) !== 0);

export interface Scroll {
  readonly tick: number;
  readonly offset: number;
}

/** Moves the scenery on by the road covered since the last view; asking twice for one step changes nothing. */
export const advanceScroll = (
  prev: Scroll,
  tick: number,
  speed: number,
  still: boolean,
): Scroll => {
  if (tick < prev.tick) return { tick, offset: 0 };
  if (still || tick === prev.tick) return prev.tick === tick ? prev : { tick, offset: prev.offset };
  return { tick, offset: prev.offset + ((tick - prev.tick) * speed * SCROLL_PER_PT) / 60 };
};

/** Survival time as seconds with a tenth. */
export const timeText = (ticks: number): string => (ticks / 60).toFixed(1);

export type Tone = "idle" | "won" | "lost";

export const labelOf = (
  view: RoadView,
  seat: "p1" | "p2",
  phase: string,
  isBot: boolean,
  mode: MatchMode = "friend",
): { text: string; tone: Tone } => {
  if (view.result === seat) return { text: text.lastCar, tone: "won" };
  if (view.result === "draw") return { text: playText.deadHeat, tone: "idle" };
  if (view.result !== null)
    return { text: sideText(mode, seat, text.youCrashed, text.crashedName), tone: "lost" };
  if (phase === "countdown") return { text: playText.getReady, tone: "idle" };
  if (view.crashed) return { text: text.crashed, tone: "lost" };
  return { text: isBot ? text.botDrives : text.tap, tone: "idle" };
};
