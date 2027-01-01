import type { MatchMode, Point, Seat, Size } from "@web-games/two-player-core";
import {
  type DownReason,
  type FlipView,
  HEAD_LEAN,
  HOP_TICKS,
  MAT_W,
  RECOVER_TICKS,
} from "@web-games/two-player-core/games/66-flip-wrestle";
import { sideText } from "../../shell/seats";
import { playText } from "../messages/play";
import { text as messageText } from "./messages";

export const SEAT_COLOUR = { p1: "#ff6b57", p2: "#4f9dff" } as const;
export const SEAT_DARK = { p1: "#c9432f", p2: "#2f6fcf" } as const;
/** The picture is the 120 unit mat plus this much on each side. */
export const SIDE = 10;
const VIEW_W = MAT_W + SIDE * 2;
/** How high the ground sits in the picture, as a fraction of its height. */
const GROUND = 0.58;
/** How long a dust puff lasts after a landing, in steps. */
export const PUFF_TICKS = 12;
/** Height in units of the cosmetic hop. */
const HOP_HEIGHT = 12;

export interface Frame {
  readonly scale: number;
  readonly offsetX: number;
  /** Visible height in units. */
  readonly high: number;
  /** The top of the picture in units (the ground is y = 0). */
  readonly top: number;
  readonly viewBox: string;
}

/** The seat's picture: the mat fills the width, the ground line sits a little below the middle. */
export const frameFor = ({ width, height }: Size, online = false): Frame => {
  const scale = Math.max(0.5, online ? Math.min(width / VIEW_W, height / 112) : width / VIEW_W);
  const high = height / scale;
  const top = -high * GROUND;
  return {
    scale,
    offsetX: online ? (width - VIEW_W * scale) / 2 : 0,
    high,
    top,
    viewBox: `${-SIDE} ${top.toFixed(2)} ${VIEW_W} ${high.toFixed(2)}`,
  };
};

/** A mat point (x along the mat, y up from the ground line) as a point of the seat's region in pixels. */
export const toPixel = (frame: Frame, x: number, y: number): Point => ({
  x: frame.offsetX + (x + SIDE) * frame.scale,
  y: (frame.high * GROUND - y) * frame.scale,
});

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** How far through its hop a wrestler is, 0 on the ground to 1 landing. */
export const hopProgress = (hop: number): number =>
  hop <= 0 ? 0 : 1 - Math.min(hop, HOP_TICKS) / HOP_TICKS;

/** Height off the ground of a hop at `hop` steps left. */
export const hopLift = (hop: number, height = HOP_HEIGHT): number =>
  Math.sin(Math.PI * hopProgress(hop)) * height;

/** The cosmetic tumble of a hop in degrees: a full forward turn over the hop. */
export const hopTumble = (hop: number): number => 360 * smooth(hopProgress(hop));

/** How much of the landing recovery has passed, 0 just landed to 1 ready again. */
export const recoveredBy = (recover: number): number =>
  1 - Math.min(Math.max(recover, 0), RECOVER_TICKS) / RECOVER_TICKS;

/** Steps since the wrestler landed, or null when it is not in the dust of a landing. */
export const sinceLanding = (hop: number, recover: number): number | null =>
  hop === 0 && recover > 0 && RECOVER_TICKS - recover < PUFF_TICKS ? RECOVER_TICKS - recover : null;

/** The lean as drawn: capped so a fall lies flat and no further. */
export const drawnLean = (lean: number): number => Math.max(-100, Math.min(100, lean));

/** True when a wrestler leans too far to hop cleanly. */
export const tooTilted = (lean: number): boolean => Math.abs(lean) >= HEAD_LEAN;

/** 0 none, 1 light, 2 strong. */
export const windStrength = (level: FlipView["wind"]["level"]): 0 | 1 | 2 =>
  level === "strong" ? 2 : level === "light" ? 1 : 0;

export interface Caption {
  readonly text: string;
  readonly tone: "plain" | "go" | "warn";
}

/** Why a wrestler went down, naming the side. */
const why = (mode: MatchMode, seat: Seat, reason: DownReason): string => {
  if (reason === "fall") return sideText(mode, seat, messageText.youTipped, messageText.tipped);
  if (reason === "drop") return sideText(mode, seat, messageText.youOff, messageText.off);
  return sideText(mode, seat, messageText.youHead, messageText.head);
};

/** The line under the mat for this seat. */
export const captionFor = (
  view: FlipView,
  seat: Seat,
  phase: string,
  isBot: boolean,
  mode: MatchMode = "friend",
): Caption => {
  const other: Seat = seat === "p1" ? "p2" : "p1";
  if (view.result !== null) {
    if (view.result === "draw") return { text: messageText.bothFell, tone: "plain" };
    return view.result === seat
      ? {
          text:
            view.rival.down === "drop"
              ? messageText.pushed
              : why(mode, other, view.rival.down ?? "fall"),
          tone: "go",
        }
      : { text: why(mode, seat, view.me.down ?? "fall"), tone: "warn" };
  }
  if (phase !== "playing") return { text: playText.getReady, tone: "plain" };
  if (isBot) return { text: messageText.botHops, tone: "plain" };
  if (view.me.hop > 0) return { text: messageText.hop, tone: "go" };
  if (view.me.recover > 0) return { text: messageText.landing, tone: "plain" };
  if (tooTilted(view.me.lean)) return { text: messageText.tilted, tone: "warn" };
  return { text: messageText.tap, tone: "plain" };
};
