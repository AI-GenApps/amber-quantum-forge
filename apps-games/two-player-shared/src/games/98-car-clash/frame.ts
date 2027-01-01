import type { MatchMode, Seat, Size } from "@web-games/two-player-core";
import {
  ARENA_CORNER,
  ARENA_HEIGHT,
  ARENA_LENGTH,
  type CarClashView,
  type CarView,
  PLANK_HALF,
  PLANK_PIVOT_X,
  PLANK_PIVOT_Y,
} from "@web-games/two-player-core/games/98-car-clash";
import { sideText } from "../../shell/seats";
import { playText } from "../messages/play";
import { text as messageText } from "./messages";

export const SEAT_COLOUR: Readonly<Record<Seat, string>> = { p1: "#ff6b57", p2: "#4f9dff" };

/** Touch points the hold-Drive-and-tap-Jump scheme needs on the device. */
export const MULTI_TOUCH = 4;

/** What is drawn: the pill, a little room for its rim above, and the wave strip under the floor. */
export const VIEW = {
  x: -5,
  y: -6,
  width: ARENA_LENGTH + 10,
  height: ARENA_HEIGHT + 6 + 16,
} as const;
export const VIEW_BOX = `${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`;

/** Height of the score row and the least room the two big buttons need, in pixels. */
export const HUD_HEIGHT = 30;
const CONTROLS_MIN = 124;

export interface Layout {
  /** Pixels the arena picture is tall; it is as wide as the region. */
  readonly arena: number;
  /** Pixels per arena unit. */
  readonly scale: number;
  /** Pixels left for the buttons. */
  readonly controls: number;
}

/** Splits a seat's region: score row, arena picture, then the button row with what is left. */
export const layoutFor = ({ width, height }: Size): Layout => {
  const room = Math.max(60, height - HUD_HEIGHT - CONTROLS_MIN);
  const scale = Math.max(0.5, Math.min(width / VIEW.width, room / VIEW.height));
  const arena = Math.round(VIEW.height * scale);
  return { arena, scale, controls: height - HUD_HEIGHT - arena };
};

/** A height above the floor (y up) as a height on the picture (y down). */
export const upY = (y: number): number => ARENA_HEIGHT - y;

/** The pill: a floor, a ceiling and end walls with rounded corners, as a closed path. */
export const arenaPath = (): string => {
  const c = ARENA_CORNER;
  const w = ARENA_LENGTH;
  const h = ARENA_HEIGHT;
  return `M${c} 0H${w - c}A${c} ${c} 0 0 1 ${w} ${c}V${h - c}A${c} ${c} 0 0 1 ${w - c} ${h}H${c}A${c} ${c} 0 0 1 0 ${h - c}V${c}A${c} ${c} 0 0 1 ${c} 0Z`;
};

/** The transform that puts a car's own frame (y up, facing right when facing is 1) on the picture. */
export const carTransform = (car: CarView): string =>
  `translate(${car.x.toFixed(2)} ${upY(car.y).toFixed(2)}) rotate(${((-car.a * 180) / Math.PI).toFixed(1)}) scale(${car.facing} 1)`;

/** The plank's transform about its pivot. */
export const plankTransform = (angle: number): string =>
  `rotate(${((-angle * 180) / Math.PI).toFixed(2)} ${PLANK_PIVOT_X} ${upY(PLANK_PIVOT_Y)})`;

export const PLANK = {
  x: PLANK_PIVOT_X - PLANK_HALF,
  y: upY(PLANK_PIVOT_Y) - 1.5,
  width: PLANK_HALF * 2,
  height: 3,
} as const;

/** Wheel turn in degrees for the ground a car has covered. */
export const wheelTurn = (x: number): number => x * 38;

/** A wavy strip below the floor as a path: `waves` humps of `amp` units at height `y`, shifted by `shift`. */
export const wavePath = (y: number, amp: number, waves: number, shift: number): string => {
  const step = (ARENA_LENGTH + 20) / (waves * 2);
  let d = `M${-10 + shift - 2 * step} ${y}`;
  for (let i = 0; i < waves * 2 + 2; i += 1) {
    d += `q${(step / 2).toFixed(2)} ${i % 2 === 0 ? -amp : amp} ${step.toFixed(2)} 0`;
  }
  return d;
};

/** A seat's button label for the jump button: it jumps on the ground and flips in the air. */
export const jumpLabel = (car: CarView): "jump" | "flip" | "wait" =>
  car.grounded ? "jump" : car.canFlip ? "flip" : "wait";

export interface Caption {
  readonly text: string;
  readonly tone: "plain" | "go" | "warn";
}

/** The line in the arena for this seat. */
export const captionFor = (
  view: CarClashView,
  phase: string,
  isBot: boolean,
  toggle: boolean,
  mode: MatchMode = "friend",
  me: Seat = "p1",
): Caption => {
  const other: Seat = me === "p1" ? "p2" : "p1";
  if (view.ended) {
    if (view.hits.own === view.hits.rival) return { text: playText.levelBell, tone: "plain" };
    return view.hits.own > view.hits.rival
      ? { text: sideText(mode, me, messageText.youClash, messageText.winsClash), tone: "go" }
      : { text: sideText(mode, other, messageText.youClash, messageText.winsClash), tone: "warn" };
  }
  if (phase === "countdown") return { text: playText.getReady, tone: "plain" };
  if (view.frozen) return { text: messageText.headHit, tone: "go" };
  if (isBot) return { text: messageText.botDrives, tone: "plain" };
  return {
    text: toggle ? messageText.tapControls : messageText.holdControls,
    tone: "plain",
  };
};
