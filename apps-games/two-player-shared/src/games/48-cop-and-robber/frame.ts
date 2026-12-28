import type { Point, Size } from "@web-games/two-player-core";
import {
  type ChaseView,
  type ConeView,
  ROOM_H,
  ROOM_W,
} from "@web-games/two-player-core/games/48-cop-and-robber";

export const SEAT_COLOUR = { p1: "#ff6b57", p2: "#4f9dff" } as const;
/** Pixels of finger drag that mean full stick, as the rules say. */
export const STICK_RADIUS = 36;

/** The room kept on each side of the floor, in pixels, for the coins and the caption. */
export const SIDE_ROOM = 70;

export interface RoomFrame {
  /** Pixels per room unit. */
  readonly scale: number;
  /** Visible area in room units; the 100 by 160 room sits in the middle of it. */
  readonly wide: number;
  readonly high: number;
  readonly left: number;
  readonly top: number;
  readonly viewBox: string;
}

/** One seat's picture of the whole room, upright, with the dark ground running past the walls. */
export const frameFor = ({ width, height }: Size): RoomFrame => {
  const scale = Math.max(0.5, Math.min((width - SIDE_ROOM * 2) / ROOM_W, height / ROOM_H));
  const wide = width / scale;
  const high = height / scale;
  const left = -(wide - ROOM_W) / 2;
  const top = -(high - ROOM_H) / 2;
  return { scale, wide, high, left, top, viewBox: `${left} ${top} ${wide} ${high}` };
};

/** A room point as pixels in the seat's region. */
export const toPixel = (frame: RoomFrame, at: Point): Point => ({
  x: (at.x - frame.left) * frame.scale,
  y: (at.y - frame.top) * frame.scale,
});

/** The stick for the core: x to the right, y toward the top of the seat's screen, -1 to 1. */
export const stickToSteer = (stick: Point): Point => {
  const round = (value: number): number => Math.round(value * 100) / 100 || 0;
  return { x: round(stick.x), y: round(-stick.y) };
};

/** Whole seconds left on the timer disc. */
export const secondsLeft = (ticks: number): number => Math.ceil(Math.max(0, ticks) / 60);

const fmt = (n: number): string => n.toFixed(3);

/** The flashlight as a wedge from the lamp: a sector of the cone's half angle and length. */
export const conePath = (cone: ConeView): string => {
  const a = cone.aim - cone.half;
  const b = cone.aim + cone.half;
  const start = { x: cone.x + Math.cos(a) * cone.length, y: cone.y + Math.sin(a) * cone.length };
  const end = { x: cone.x + Math.cos(b) * cone.length, y: cone.y + Math.sin(b) * cone.length };
  return `M${fmt(cone.x)} ${fmt(cone.y)}L${fmt(start.x)} ${fmt(start.y)}A${cone.length} ${cone.length} 0 0 1 ${fmt(end.x)} ${fmt(end.y)}Z`;
};

/** True when a point sits inside the light (the robber is slowed there). */
export const litBy = (cone: ConeView, at: Point): boolean => {
  const dx = at.x - cone.x;
  const dy = at.y - cone.y;
  if (Math.hypot(dx, dy) > cone.length) return false;
  let turn = Math.atan2(dy, dx) - cone.aim;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn < -Math.PI) turn += Math.PI * 2;
  return Math.abs(turn) <= cone.half;
};

/** The robber and the cop in this seat's picture, whichever role the seat plays. */
export const actorsOf = (view: ChaseView) =>
  view.role === "robber"
    ? { robber: view.me, cop: view.rival }
    : { robber: view.rival, cop: view.me };

/** What a leg ended with: caught (the cop banked the coins) or the clock ran out. */
export interface LegEnd {
  readonly caught: boolean;
  readonly coins: number;
  /** The role this seat had in the leg that just ended. */
  readonly role: ChaseView["role"];
}

/** The leg that ended between two views, or null when none did. */
export const legEnded = (before: ChaseView, now: ChaseView): LegEnd | null =>
  before.phase === "run" && now.phase !== "run"
    ? { caught: before.legTicksLeft > 1, coins: before.legCoins, role: before.role }
    : null;

export interface Caption {
  readonly text: string;
  readonly tone: "plain" | "go" | "warn";
}

/** The line under the room: who plays here, then what to do. */
export const captionFor = (
  view: ChaseView,
  phase: string,
  isBot: boolean,
  ended: LegEnd | null,
): Caption => {
  if (isBot)
    return { text: view.role === "robber" ? "Bot robs here" : "Bot patrols here", tone: "plain" };
  if (phase === "countdown") return { text: "Get ready", tone: "plain" };
  if (view.phase === "swap") {
    const next = view.role === "robber" ? "Cop" : "Robber";
    const what = ended?.caught
      ? ended.role === "robber"
        ? "Caught! Coins lost."
        : "Caught! Coins are yours."
      : "Time is up.";
    return { text: `${what} Next you are the ${next}`, tone: "warn" };
  }
  if (view.phase === "done") return { text: "All done", tone: "plain" };
  return view.role === "robber"
    ? { text: "Robber: grab coins, dodge the light", tone: "go" }
    : { text: "Cop: catch the robber", tone: "go" };
};
