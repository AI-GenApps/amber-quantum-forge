import type { MatchMode, Point, Seat, Seat as SideSeat, Size } from "@web-games/two-player-core";
import {
  CENTER_X,
  CENTER_Y,
  GOAL_LEFT,
  GOAL_RIGHT,
  PITCH_HEIGHT,
  PITCH_WIDTH,
  POCKET_DEPTH,
  type SoccerView,
} from "@web-games/two-player-core/games/108-mini-soccer";
import { fill } from "../../i18n";
import { winText } from "../../shell/seats";
import { playText } from "../messages/play";
import { text as messageText } from "./messages";

export const SEAT_COLOUR: Readonly<Record<Seat, string>> = { p1: "#ff6b57", p2: "#4f9dff" };
/** The keeper wears a darker tone of its seat colour. */
export const KEEPER_COLOUR: Readonly<Record<Seat, string>> = { p1: "#b9382a", p2: "#2a64b8" };

/** Pixels of finger drag that mean full speed, as the rules say. */
export const STICK_RADIUS = 36;

/** The picture of the pitch for one seat: pitch and both net pockets in the middle of its region. */
export interface PitchFrame {
  /** Pixels per pitch unit. */
  readonly scale: number;
  readonly wide: number;
  readonly high: number;
  readonly left: number;
  readonly top: number;
  readonly viewBox: string;
}

const VIEW_HEIGHT = PITCH_HEIGHT + POCKET_DEPTH * 2;

export const frameFor = ({ width, height }: Size, online = false): PitchFrame => {
  const reserve = online && width < height ? 96 : 0;
  const scale = Math.max(0.5, Math.min(width / PITCH_WIDTH, (height - reserve) / VIEW_HEIGHT));
  const wide = width / scale;
  const high = height / scale;
  const left = -(wide - PITCH_WIDTH) / 2;
  const top = -POCKET_DEPTH - (high - VIEW_HEIGHT) / 2;
  return { scale, wide, high, left, top, viewBox: `${left} ${top} ${wide} ${high}` };
};

/** A pitch point as pixels in the seat's region. */
export const toPixel = (frame: PitchFrame, at: Point): Point => ({
  x: (at.x - frame.left) * frame.scale,
  y: (at.y - frame.top) * frame.scale,
});

/** The stick for the core: x to the right, y toward the top of the seat's screen, -1 to 1. */
export const stickToSteer = (stick: Point): Point => {
  const round = (value: number): number => Math.round(value * 100) / 100 || 0;
  return { x: round(stick.x), y: round(-stick.y) };
};

/** The heading of a player: along its velocity once it moves, else the last heading it had. */
export const headingOf = (vx: number, vy: number, last: number): number =>
  Math.hypot(vx, vy) > 4 ? Math.atan2(vy, vx) : last;

export const degrees = (radians: number): number => (radians * 180) / Math.PI;

/** Seconds of play left, rounded up. */
export const secondsLeft = (time: number): number => Math.ceil(Math.max(0, time));

/** The clock as minutes and seconds: 1:30. */
export const clockText = (time: number): string => {
  const total = secondsLeft(time);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

/** Ten mown stripes down the pitch, each a band of equal height. */
export const STRIPES = Array.from({ length: 10 }, (_, i) => ({
  y: (i * PITCH_HEIGHT) / 10,
  height: PITCH_HEIGHT / 10,
  light: i % 2 === 0,
}));

/** The chalk: the touchline box, halfway line, centre circle and a box in front of each goal. */
export const CHALK = {
  boxWidth: GOAL_RIGHT - GOAL_LEFT + 12,
  boxDepth: 20,
  circle: 14,
  spotX: CENTER_X,
  spotY: CENTER_Y,
} as const;

/** The nets: lattice lines across a pocket, `step` apart. */
export const netLines = (
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  step: number,
): readonly {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}[] => {
  const lines: { x1: number; y1: number; x2: number; y2: number }[] = [];
  for (let x = x0 + step; x < x1; x += step) lines.push({ x1: x, y1: y0, x2: x, y2: y1 });
  for (let y = y0 + step; y < y1; y += step) lines.push({ x1: x0, y1: y, x2: x1, y2: y });
  return lines;
};

export interface Caption {
  readonly text: string;
  readonly tone: "plain" | "go" | "warn";
}

/** The line under the pitch for this seat. */
export const captionFor = (
  view: SoccerView,
  phase: string,
  isBot: boolean,
  mode: MatchMode = "friend",
  me: SideSeat = "p1",
): Caption => {
  const other: SideSeat = me === "p1" ? "p2" : "p1";
  if (view.ended) {
    if (view.goals.own === view.goals.rival)
      return { text: messageText.levelWhistle, tone: "plain" };
    return view.goals.own > view.goals.rival
      ? { text: fill(messageText.fullTime, { winner: winText(mode, me) }), tone: "go" }
      : { text: fill(messageText.fullTime, { winner: winText(mode, other) }), tone: "warn" };
  }
  if (phase === "countdown") return { text: playText.getReady, tone: "plain" };
  if (view.paused) return { text: messageText.kickOff, tone: "go" };
  if (isBot) return { text: messageText.botRuns, tone: "plain" };
  if (view.overtime) return { text: messageText.golden, tone: "go" };
  return { text: messageText.drag, tone: "plain" };
};
