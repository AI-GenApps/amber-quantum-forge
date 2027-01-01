import type { MatchMode } from "@web-games/two-player-core";
import type { CabView } from "@web-games/two-player-core/games/65-cab-dash";
import {
  CAB_LENGTH,
  JUMP_TICKS,
  STUMBLE_TICKS,
} from "@web-games/two-player-core/games/65-cab-dash";
import { fill } from "../../i18n";
import { opponentName } from "../../shell/seats";
import { playText } from "../messages/play";
import { text } from "./messages";

export const SEAT_COLOUR = { p1: "#FF6B57", p2: "#4F9DFF" } as const;

/** Logical drawing space of one road (the view scales it to the region). */
export const STAGE = { width: 390, height: 380 } as const;
export const CENTRE_X = STAGE.width / 2;
export const HORIZON_Y = 112;
/** Where the cab's wheels meet the road. */
export const CAB_Y = 318;
const LANE_W = 100;
/** Size of road objects at the bottom edge of the picture. */
export const BOTTOM_SCALE = (STAGE.height - HORIZON_Y) / (CAB_Y - HORIZON_Y);
/** Metres from the camera to the cab's rear face, which is drawn at full size. */
export const CAB_DEPTH = 8;
/** Nothing nearer than this is drawn (a car that has just gone by). */
const MIN_DEPTH = 2.5;
const MAX_DEPTH = 420;
const FLAG_AT = [300, 600, 900] as const;

/** Size of an object at `depth` metres from the camera, 1 at the cab. */
export const scaleAt = (depth: number): number => CAB_DEPTH / Math.max(MIN_DEPTH, depth);

/** The screen y of a point on the road at `depth`. */
export const roadY = (depth: number): number => HORIZON_Y + (CAB_Y - HORIZON_Y) * scaleAt(depth);

/** The screen x of a lane position (0 left, 1 middle, 2 right) at `depth`. */
export const laneAt = (lane: number, depth: number): number =>
  CENTRE_X + (lane - 1) * LANE_W * scaleAt(depth);

/** Depth of a car's rear face when the cab's front is `dist` metres behind the car's front. */
export const depthOfRow = (dist: number): number => dist + CAB_DEPTH;

/** Cars that have gone by fade out as they leave the picture. */
export const rowOpacity = (dist: number): number =>
  dist >= -CAB_LENGTH ? 1 : Math.max(0, 1 + (dist + CAB_LENGTH) / 3.5);

type CarKind = "hatch" | "van";
const CAR_COLOURS = ["#2ec4b6", "#8e4a9e", "#ffb347"] as const;

export interface CarLook {
  readonly kind: CarKind;
  readonly colour: string;
}

/** Fixed by where the row stands on the road (metres from the start) and its lane, so a car never changes its look. */
export const lookOf = (rowAt: number, lane: number): CarLook => {
  const hash = Math.abs(Math.round(rowAt) + lane * 7);
  return {
    kind: hash % 3 === 0 ? "van" : "hatch",
    colour: CAR_COLOURS[hash % CAR_COLOURS.length] ?? "#2ec4b6",
  };
};

/** Lane-line dashes at their phase on the road; still when motion is reduced. */
export const dashDepths = (distance: number, still: boolean): number[] => {
  const phase = still ? 0 : distance % 8;
  const out: number[] = [];
  for (let k = 0; k < 40; k += 1) {
    const depth = k * 8 - phase + CAB_DEPTH - 3;
    if (depth >= 4 && depth <= MAX_DEPTH) out.push(depth);
  }
  return out;
};

/** Roadside trees by their place along the road (every 28 m, left and right). */
export const treeDepths = (
  distance: number,
  still: boolean,
): { depth: number; side: -1 | 1; n: number }[] => {
  const from = still ? 0 : distance;
  const out: { depth: number; side: -1 | 1; n: number }[] = [];
  const first = Math.floor(from / 28);
  for (let n = first; n < first + 12; n += 1) {
    const depth = n * 28 - from + CAB_DEPTH;
    if (depth >= 5 && depth <= 260) out.push({ depth, side: n % 2 === 0 ? -1 : 1, n });
  }
  return out;
};

/** The finish line and the distance flags, as depths that are still ahead. */
export const markDepths = (
  distance: number,
  finish: number,
): { depth: number; finish: boolean }[] => {
  const out: { depth: number; finish: boolean }[] = [];
  for (const at of FLAG_AT) {
    const depth = at - distance + CAB_DEPTH;
    if (at < finish && depth >= 5 && depth <= MAX_DEPTH) out.push({ depth, finish: false });
  }
  const depth = finish - distance + CAB_DEPTH;
  if (depth >= 5 && depth <= MAX_DEPTH) out.push({ depth, finish: true });
  return out;
};

/** How high the cab is above the road: a smooth hop over the jump's length. */
export const liftOf = (air: number): number =>
  air <= 0 ? 0 : Math.sin(Math.PI * (1 - air / JUMP_TICKS)) * 62;

/** The cab's turn in degrees while it changes lane, toward the way it is going. */
export const tiltOf = (lanePos: number, lane: number): number => -(lanePos - lane) * 10 + 0;

/** A wobble while the cab stumbles after a crash. */
export const wobbleOf = (stumble: number, still: boolean): number =>
  stumble <= 0 || still ? 0 : Math.sin((STUMBLE_TICKS - stumble) * 1.1) * 5;

export const kmh = (speed: number): number => Math.round(speed * 3.6);

export const remainingOf = (view: CabView): number =>
  Math.max(0, Math.ceil(view.finish - view.own.distance));

export const shareOf = (distance: number, finish: number): number =>
  Math.max(0, Math.min(1, distance / finish));

export type Tone = "idle" | "won" | "lost";

export const labelOf = (
  view: CabView,
  seat: "p1" | "p2",
  phase: string,
  isBot: boolean,
  mode: MatchMode = isBot ? "bot" : "friend",
): { text: string; tone: Tone } => {
  if (view.winner === seat) return { text: text.first, tone: "won" };
  if (view.winner === "draw") return { text: text.photo, tone: "idle" };
  if (view.winner !== null)
    return { text: fill(text.crossedFirst, { name: opponentName(mode, seat) }), tone: "lost" };
  if (phase === "countdown") return { text: playText.getReady, tone: "idle" };
  if (view.own.stumble > 0) return { text: text.crash, tone: "lost" };
  return { text: isBot ? text.botDrives : text.swipe, tone: "idle" };
};

export type Size = { readonly width: number; readonly height: number };

/** Pixels per drawing unit: the picture fills the region, anchored at the bottom (the sky may be cropped). */
export const stageScale = (size: Size): number =>
  Math.max(size.width / STAGE.width, size.height / STAGE.height);

/** A point of the drawing as a pixel in the seat region, for sounds and sparks. */
export const toPixels = (
  at: { x: number; y: number },
  size: Size,
  online = false,
): { x: number; y: number } => {
  const scale = online
    ? Math.min(size.width / STAGE.width, size.height / STAGE.height)
    : stageScale(size);
  return {
    x: size.width / 2 + (at.x - STAGE.width / 2) * scale,
    y: size.height - (STAGE.height - at.y) * scale,
  };
};
