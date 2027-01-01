import type { MatchMode, Point, Seat, Size } from "@web-games/two-player-core";
import { CHEESE_TO_WIN, YARD_H, YARD_W } from "@web-games/two-player-core/games/80-cheese-dash";
import { fill } from "../../i18n";
import { sideName, winText } from "../../shell/seats";
import { playText } from "../messages/play";
import { text as messageText } from "./messages";

/** The yard's middle line: each seat draws the half of the yard nearest to it. */
export const SEAM = YARD_H / 2;

export const SEAT_COLOUR = { p1: "#FF6B57", p2: "#4F9DFF" } as const;
export const SEAT_BELLY = { p1: "#FFD3C7", p2: "#CFE3FF" } as const;
export const YARD = {
  floor: "#66783A",
  floorLight: "#7C9145",
  grid: "#A9BE6A",
  border: "#F2E8C4",
  strip: "#E04F4F",
  paw: "#98A0AE",
  pawDark: "#6F7787",
  cheese: "#FFD166",
  cheeseDark: "#D49A1F",
} as const;

/** Where a yard point lands in a seat's own, upright frame: seat 2 sees the yard turned half a turn. */
export const toFrame = (seat: Seat, x: number, y: number): Point =>
  seat === "p2" ? { x: YARD_W - x, y: YARD_H - y } : { x, y };

export interface Frame {
  /** Pixels per yard unit. */
  readonly scale: number;
  /** Left edge of the yard in the seat's region, in pixels. */
  readonly left: number;
  readonly top?: number;
}

/** The lower half of the yard (the seat's own half) fits the region, centred across, flush to the seam. */
export const frameFor = (size: Size, online = false): Frame => {
  if (online) {
    const scale = Math.min(size.width / YARD_W, size.height / YARD_H);
    return {
      scale,
      left: (size.width - YARD_W * scale) / 2,
      top: (size.height - YARD_H * scale) / 2,
    };
  }
  const scale = Math.max(0.1, Math.min(size.width / YARD_W, size.height / SEAM));
  return { scale, left: (size.width - YARD_W * scale) / 2 };
};

/** A yard point as a pixel in the seat's region; points past the seam are clamped to its edge. */
export const toPixel = (frame: Frame, seat: Seat, x: number, y: number): Point => {
  const at = toFrame(seat, x, y);
  return {
    x: frame.left + at.x * frame.scale,
    y:
      frame.top === undefined
        ? Math.max(0, at.y - SEAM) * frame.scale
        : frame.top + at.y * frame.scale,
  };
};

export const viewBoxOf = (online = false): string =>
  online ? `0 0 ${YARD_W} ${YARD_H}` : `0 ${SEAM} ${YARD_W} ${SEAM}`;

export interface Label {
  readonly text: string;
  readonly tone: "idle" | "go" | "won" | "lost" | "draw";
}

/** The words on the run pad. */
export const labelFor = (
  winner: Seat | "draw" | null,
  seat: Seat,
  isBot: boolean,
  pressed: boolean,
  dazed: boolean,
  mode: MatchMode = "friend",
): Label => {
  if (winner === "draw") return { text: playText.deadHeat, tone: "draw" };
  if (winner !== null) {
    return winner === seat
      ? {
          text: fill(messageText.won, { goal: CHEESE_TO_WIN, winner: winText(mode, seat) }),
          tone: "won",
        }
      : { text: fill(playText.gotThereFirst, { name: sideName(mode, winner) }), tone: "lost" };
  }
  if (isBot) return { text: messageText.botRuns, tone: "idle" };
  if (dazed) return { text: messageText.dazed, tone: "lost" };
  return pressed
    ? { text: messageText.run, tone: "go" }
    : { text: messageText.holdToRun, tone: "idle" };
};
