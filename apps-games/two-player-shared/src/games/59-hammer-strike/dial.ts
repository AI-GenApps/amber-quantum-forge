import type { Seat, Size } from "@web-games/two-player-core";
import {
  type HammerView,
  hitScore,
  MAX_ANGLE,
  SWINGS,
} from "@web-games/two-player-core/games/59-hammer-strike";
import { fill } from "../../i18n";
import { playText } from "../messages/play";
import { text } from "./messages";

/** The seat's stage in drawing units; the svg scales it to fit the seat and centres it. */
export const STAGE = { width: 400, height: 350 } as const;
/** Where the needle turns: the middle of the dark box at the foot of the tower. */
export const PIVOT = { x: 200, y: 300 } as const;
/** Radius of the scale, of the needle, and of the tick numbers (which sit inside the rim). */
export const RADIUS = 170;
export const NEEDLE = 160;
export const LABEL_RADIUS = 146;
/** Slices of the scale: one per 6 degrees, 20 across the 120 degree sweep. */
const SLICES = 20;
const SLICE_DEGREES = (MAX_ANGLE * 2) / SLICES;

/** Steps the mallet takes to swing in after a strike. */
const MALLET_TICKS = 8;
export const MALLET_RAISED = 25;
export const MALLET_STRUCK = -78;
export const MALLET_PIVOT = { x: 330, y: 338 } as const;

/** A point at `angle` degrees from straight up (positive to the right) and `radius` from the pivot. */
export const polar = (angle: number, radius: number): { x: number; y: number } => {
  const rad = (angle * Math.PI) / 180;
  return { x: PIVOT.x + radius * Math.sin(rad), y: PIVOT.y - radius * Math.cos(rad) };
};

const fixed = (n: number): string => n.toFixed(2);

/** One wedge of the scale from the pivot out to the rim. */
export const slicePath = (slice: number): string => {
  const from = -MAX_ANGLE + slice * SLICE_DEGREES;
  const a = polar(from, RADIUS);
  const b = polar(from + SLICE_DEGREES, RADIUS);
  return `M${PIVOT.x},${PIVOT.y} L${fixed(a.x)},${fixed(a.y)} A${RADIUS},${RADIUS} 0 0 1 ${fixed(b.x)},${fixed(b.y)} Z`;
};

/** Score under the middle of a slice, used to colour it: the closer to the centre line, the warmer. */
export const sliceScore = (slice: number): number =>
  hitScore(-MAX_ANGLE + (slice + 0.5) * SLICE_DEGREES);

/** Colour band 1 (palest) to 5 (gold) for a score. */
export const band = (score: number): 1 | 2 | 3 | 4 | 5 =>
  score >= 90 ? 5 : score >= 70 ? 4 : score >= 50 ? 3 : score >= 30 ? 2 : 1;

/** Tick numbers every 10 from 0 to 90; the 100 sits under the bell at the top. */
export const TICK_SCORES = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90] as const;

/** The needle angle where a score is read, to the right of the centre line. */
export const angleForScore = (score: number): number => MAX_ANGLE * (1 - score / 100);

/** Mallet angle: raised and leaning away, then down onto the pivot box (ease-out). */
export const malletAngle = (sinceStrike: number | null, still: boolean): number => {
  if (sinceStrike === null) return MALLET_RAISED;
  const t = still ? 1 : Math.min(1, Math.max(0, sinceStrike / MALLET_TICKS));
  const eased = 1 - (1 - t) * (1 - t);
  return MALLET_RAISED + (MALLET_STRUCK - MALLET_RAISED) * eased;
};

/** Where the stage sits inside a seat region: uniform scale, centred. */
export const fitStage = ({ width, height }: Size): { scale: number; left: number; top: number } => {
  const scale = Math.max(0.01, Math.min(width / STAGE.width, height / STAGE.height));
  return {
    scale,
    left: (width - STAGE.width * scale) / 2,
    top: (height - STAGE.height * scale) / 2,
  };
};

export const swingLabel = (view: HammerView): string =>
  view.sudden
    ? playText.suddenDeath
    : fill(text.swing, { n: Math.min(view.swing, SWINGS), total: SWINGS });

export type HammerState = "open" | "won" | "lost";

export const hammerState = (view: HammerView, seat: Seat): HammerState =>
  view.winner === null ? "open" : view.winner === seat ? "won" : "lost";

/** Words at the foot of the stage: what this seat is doing right now. */
export const footLabel = (view: HammerView, countdown: boolean, isBot: boolean): string => {
  const state = hammerState(view, view.you);
  if (state === "won") return text.strongest;
  if (state === "lost") return text.beaten;
  if (view.struck) return view.phase === "result" ? text.nextSoon : text.struck;
  if (isBot) return text.botStrikes;
  return countdown ? playText.getReady : text.tap;
};
