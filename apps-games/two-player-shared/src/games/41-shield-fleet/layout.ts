import type { MatchMode, Point, Seat, Size } from "@web-games/two-player-core";
import {
  CENTRE_X,
  hullY,
  SEA_H,
  SEA_W,
  type ShieldView,
} from "@web-games/two-player-core/games/41-shield-fleet";
import { sideText } from "../../shell/seats";
import { text as gameText } from "./messages";

/** How far the middle of the sea sits above the region: none, so no ball is lost under the score bar. */
export const STRIP_HALF = 0;
/** The picture runs this far above the region, under the strip. */
export const STRIP_BLEED = 60;
/** World y of the middle of the sea, where the two seats' pictures meet. */
export const MIDDLE_Y = SEA_H / 2;
/** How far below the hull front line the boat is drawn. */
export const BOAT_DEPTH = 18;

/** Pixels kept under the boat for the hint. */
const HINT_BAND = 40;

export interface SeaLayout {
  /** Pixels per sea unit. */
  readonly scale: number;
  readonly left: number;
  readonly middle?: number;
}

/** Each seat draws its own half of the sea, its boat at the bottom; the far half is the other seat's picture. */
export const seaLayout = (size: Size, online = false): SeaLayout => {
  const hull = hullY("p1");
  if (online) {
    const middle = Math.max(1, size.height - 44) / 2;
    const scale = Math.min(
      Math.max(1, size.width - 8) / SEA_W,
      middle / (hull + BOAT_DEPTH + 3 - MIDDLE_Y),
    );
    return { scale, middle, left: (size.width - SEA_W * scale) / 2 };
  }
  const scale = Math.max(
    1,
    Math.min(
      (size.width - 8) / SEA_W,
      (size.height + STRIP_HALF - HINT_BAND) / (hull + BOAT_DEPTH - MIDDLE_Y),
    ),
  );
  return { scale, left: (size.width - SEA_W * scale) / 2 };
};

/** Pixel y of the world y 0 line of the group that holds the sea. */
export const originY = (layout: SeaLayout): number =>
  (layout.middle ?? -STRIP_HALF) - MIDDLE_Y * layout.scale;

export const toPixel = (layout: SeaLayout, point: Point): Point => ({
  x: layout.left + point.x * layout.scale,
  y: originY(layout) + point.y * layout.scale,
});

/** A pixel x in the seat's region as a sea x; the core clamps it to the sea. */
export const toSeaX = (layout: SeaLayout, pixelX: number): number =>
  (pixelX - layout.left) / layout.scale;

const other = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

/** Where the line from a cannon at the middle of one hull to the target on the other crosses y. */
export const aimLineX = (fromY: number, toY: number, targetX: number, y: number): number =>
  CENTRE_X + ((targetX - CENTRE_X) * (y - fromY)) / (toY - fromY);

/** Heading of the barrel in degrees, 0 pointing up the screen (toward the rival boat). */
export const barrelAngle = (targetX: number): number =>
  (Math.atan2(targetX - CENTRE_X, hullY("p1") - hullY("p2")) * 180) / Math.PI;

export type Result = "open" | "won" | "lost" | "draw";

/** Who is ahead: hits, then blocks, as the core settles a stalled match. */
export const resultFor = (view: ShieldView, seat: Seat): Result => {
  if (!view.over) return "open";
  const rival = other(seat);
  if (view.hits[seat] !== view.hits[rival])
    return view.hits[seat] > view.hits[rival] ? "won" : "lost";
  if (view.blocks[seat] !== view.blocks[rival])
    return view.blocks[seat] > view.blocks[rival] ? "won" : "lost";
  return "draw";
};

export interface Caption {
  readonly text: string;
  readonly tone: "plain" | "good" | "bad";
}

export const captionFor = (
  view: ShieldView,
  seat: Seat,
  phase: string,
  isBot: boolean,
  mode: MatchMode = isBot ? "bot" : "friend",
): Caption => {
  const result = resultFor(view, seat);
  if (result === "won")
    return {
      text: sideText(mode, seat, gameText.yourFleetWinsBang, gameText.fleetWinsBang),
      tone: "good",
    };
  if (result === "lost")
    return {
      text: sideText(mode, other(seat), gameText.yourFleetWins, gameText.fleetWins),
      tone: "bad",
    };
  if (result === "draw") return { text: gameText.drawn, tone: "plain" };
  if (phase === "countdown") return { text: gameText.getReady, tone: "plain" };
  return { text: isBot ? gameText.botDefends : gameText.slide, tone: "plain" };
};
