import type { HookPhase, ReelView } from "@web-games/two-player-core/games/77-reel-race";
import { fill } from "../../i18n";
import { seatText } from "../../shell/messages/seats";
import { playText } from "../messages/play";
import { text } from "./messages";

/** Logical drawing space of one pond (the view scales it to the region). The core's pond is 390 wide and 480 deep. */
export const STAGE = { width: 390, height: 540 } as const;
/** Where the line leaves the rod: the middle of the seat's near edge. */
// The strip under the anchor holds the angler and their boat.
export const ANCHOR = { x: STAGE.width / 2, y: STAGE.height - 66 } as const;
export const WIN_POINTS = 25;
/** The sweep of the aim, in radians either side of straight ahead. */
export const SWEEP = (50 * Math.PI) / 180;
export const AIM_LINE = 170;

export interface Pt {
  readonly x: number;
  readonly y: number;
}

/** A pond-frame point (x across, y out from the seat's edge) on the stage. */
export const toStage = (x: number, y: number): Pt => ({ x: ANCHOR.x + x, y: ANCHOR.y - y });

/** The stage point at `r` along a line cast at `angle` from straight ahead. */
export const along = (angle: number, r: number): Pt =>
  toStage(r * Math.sin(angle), r * Math.cos(angle));

/** A line from the rod to a point, sagging a little to the side like a line with weight. */
export const linePath = (to: Pt): string => {
  const mid = { x: (ANCHOR.x + to.x) / 2, y: (ANCHOR.y + to.y) / 2 };
  const dx = to.x - ANCHOR.x;
  const dy = to.y - ANCHOR.y;
  const len = Math.hypot(dx, dy) || 1;
  const sag = Math.min(10, len / 14);
  return `M${ANCHOR.x} ${ANCHOR.y} Q${mid.x - (dy / len) * sag} ${mid.y + (dx / len) * sag} ${to.x} ${to.y}`;
};

/** Which way a line cast at `angle` points on the screen, in degrees (0 is to the right). */
export const lineDegrees = (angle: number): number =>
  (Math.atan2(-Math.cos(angle), Math.sin(angle)) * 180) / Math.PI;

const _seconds = (ticks: number): string => (ticks / 60).toFixed(1);

export interface Splash {
  readonly at: number;
  readonly gained: number;
}

/** True while the line is out: the seat is busy with a cast, a fish or a zap. */
const _lineOut = (phase: HookPhase): boolean => phase !== "aim";

export const labelOf = (
  view: ReelView,
  seat: "p1" | "p2",
  phase: string,
  isBot: boolean,
  rival: string = seatText.blue,
): { text: string; tone: "idle" | "won" | "lost" } => {
  if (view.result === seat) return { text: text.first, tone: "won" };
  if (view.result === "draw") return { text: playText.deadHeat, tone: "idle" };
  if (view.result !== null)
    return { text: fill(playText.gotThereFirst, { name: rival }), tone: "lost" };
  if (phase === "countdown") return { text: playText.getReady, tone: "idle" };
  if (isBot) return { text: text.botFishes, tone: "idle" };
  switch (view.hook.phase) {
    case "aim":
      return { text: text.cast, tone: "idle" };
    case "flying":
      return { text: text.casting, tone: "idle" };
    case "reel":
      return { text: text.reel, tone: "idle" };
    case "locked":
      return { text: text.zapped, tone: "lost" };
    default:
      return { text: text.comingHome, tone: "idle" };
  }
};
