import type { MatchMode, Point, Seat, Size } from "@web-games/two-player-core";
import {
  COURT_L,
  COURT_W,
  NET_Y,
  TARGET_POINTS,
  type VolleyView,
} from "@web-games/two-player-core/games/46-crab-volley";
import { fill } from "../../i18n";
import { resultText } from "../../kits/messages/result";
import { sideName, sideText } from "../../shell/seats";
import { text as gameText } from "./messages";

/** The part of the world a seat draws: its own half of the court plus a margin and the net band. */
export const WORLD = {
  left: -8,
  right: COURT_W + 8,
  top: NET_Y - 7,
  bottom: COURT_L + 10,
} as const;

const WORLD_W = WORLD.right - WORLD.left;
const WORLD_H = WORLD.bottom - WORLD.top;

/** How many world units of height one unit of ball z lifts the ball on screen. */
const LIFT = 0.42;

export interface Frame {
  /** Pixels per world unit. */
  readonly scale: number;
  /** Pixel position of the world point (WORLD.left, WORLD.top). */
  readonly ox: number;
  readonly oy: number;
  readonly middle?: number;
}

/** Fits the half court into the seat's region, centred across and resting on the bottom edge. */
export const frameFor = (size: Size, online = false): Frame => {
  if (online) {
    const available = Math.max(1, size.height - 60);
    const scale = Math.min(Math.max(1, size.width - 4) / WORLD_W, available / (WORLD.bottom + 20));
    const middle = (available - (WORLD.bottom + 20) * scale) / 2 + (NET_Y + 20) * scale;
    return {
      scale,
      middle,
      ox: (size.width - WORLD_W * scale) / 2,
      oy: middle - (NET_Y - WORLD.top) * scale,
    };
  }
  const scale = Math.max(1, Math.min(size.width / WORLD_W, size.height / WORLD_H));
  return {
    scale,
    ox: (size.width - WORLD_W * scale) / 2,
    oy: size.height - WORLD_H * scale,
  };
};

/** A world point (the seat's own frame) as a pixel in the seat's region. */
export const toPixel = (frame: Frame, point: Point): Point => ({
  x: frame.ox + (point.x - WORLD.left) * frame.scale,
  y: frame.oy + (point.y - WORLD.top) * frame.scale,
});

/** A pixel in the seat's region as a world point; the inverse of `toPixel`. */
export const toWorld = (frame: Frame, pixel: Point): Point => ({
  x: (pixel.x - frame.ox) / frame.scale + WORLD.left,
  y: (pixel.y - frame.oy) / frame.scale + WORLD.top,
});

/** The ball sits on the sand at (x, y) and is drawn higher by its height. */
export const ballDrawY = (y: number, z: number): number => y - Math.max(0, z) * LIFT;

/** True when the ball is not on this seat's half (or flown above it) and gets an edge marker. */
const _ballOffscreen = (view: VolleyView): boolean =>
  view.ball.y < NET_Y + 1 || ballDrawY(view.ball.y, view.ball.z) < WORLD.top + 3;

/** Seat that won (or "draw") once the match is over; points decide it. */
export const winnerOf = (view: VolleyView): Seat | "draw" | null => {
  if (!view.over) return null;
  const { p1, p2 } = view.points;
  return p1 === p2 ? "draw" : p1 > p2 ? "p1" : "p2";
};

export interface Caption {
  readonly text: string;
  /** Why the last point went the way it did, or empty. */
  readonly why: string;
  readonly tone: "plain" | "good" | "bad";
}

/** What a seat's caption says: the end of the match, the last point and the serve. */
export const captionFor = (
  view: VolleyView,
  seat: Seat,
  phase: string,
  isBot: boolean,
  mode: MatchMode = isBot ? "bot" : "friend",
): Caption => {
  const winner = winnerOf(view);
  if (winner === "draw") return { text: gameText.drawn, why: "", tone: "plain" };
  if (winner !== null) {
    const line = sideText(mode, winner, resultText.youWin, resultText.wins);
    return { text: line, why: "", tone: winner === seat ? "good" : "bad" };
  }
  if (phase === "countdown") return { text: gameText.getReady, why: "", tone: "plain" };
  if (view.phase === "pause") {
    const serve =
      view.server === seat && !isBot
        ? gameText.yourServe
        : sideText(mode, view.server, gameText.youServe, gameText.serves);
    if (view.last === null) return { text: serve, why: "", tone: "plain" };
    const mine = view.last.winner === seat;
    return {
      text: mine
        ? fill(gameText.point, { serve })
        : fill(gameText.pointTo, { name: sideName(mode, view.last.winner), serve }),
      why: (gameText.reasons as Readonly<Record<string, string>>)[view.last.reason] ?? "",
      tone: mine ? "good" : "bad",
    };
  }
  return { text: isBot ? gameText.botPlays : gameText.drag, why: "", tone: "plain" };
};

export const POINT_GOAL = TARGET_POINTS;
