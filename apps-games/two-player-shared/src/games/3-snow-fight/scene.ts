import {
  AIM_TICKS,
  ARENA_WIDTH,
  HEALTH,
  MAX_PULL,
  MAX_THROWS,
  type SnowView,
  surfaceY,
} from "@web-games/two-player-core/games/3-snow-fight";
import { fill } from "../../i18n";
import { seatText } from "../../shell/messages/seats";
import { text } from "./messages";

/** The seat's picture in SVG units: a health strip on top, the arena (100 x 60) below it, a snow bank at the foot. */
export const STAGE = { width: 100, height: 96 } as const;
/** The arena's y = 0 sits this far down the picture. */
export const ARENA_Y = 16;
/** Where a thrower's hands are, above its base and in front of it. */
export const HAND = { x: 3, y: -5 } as const;
/** The ring around a thrower. */
export const RING = { y: -5, r: 8.5 } as const;
/** A pulled hand moves this far on the screen at full power. */
const HAND_TRAVEL = 9;
/** Room left and right of the arena that the ground and hills run into, so letterboxing never shows bare sky. */
export const BLEED = 12;

export interface Fit {
  readonly scale: number;
  readonly left: number;
  readonly top: number;
}

/** Where the picture sits inside a seat region: uniform scale, centred. */
export const fitStage = ({
  width,
  height,
}: {
  readonly width: number;
  readonly height: number;
}): Fit => {
  const scale = Math.max(0.01, Math.min(width / STAGE.width, height / STAGE.height));
  return {
    scale,
    left: (width - STAGE.width * scale) / 2,
    top: (height - STAGE.height * scale) / 2,
  };
};

/** A point of the arena as pixels in the seat region (the seat's own, upright frame). */
export const arenaToPixels = (fit: Fit, point: { readonly x: number; readonly y: number }) => ({
  x: fit.left + point.x * fit.scale,
  y: fit.top + (ARENA_Y + point.y) * fit.scale,
});

/** A drag of the finger in pixels as the pull vector in arena units. */
export const pixelsToPull = (
  fit: Fit,
  from: { readonly x: number; readonly y: number },
  to: { readonly x: number; readonly y: number },
): { dx: number; dy: number } => ({
  dx: (to.x - from.x) / fit.scale,
  dy: (to.y - from.y) / fit.scale,
});

/** Where the pulled hand is drawn, in the thrower's frame: it follows the pull direction a short way. */
export const handOffset = (
  pull: { readonly dx: number; readonly dy: number } | null,
): { x: number; y: number } => {
  if (pull === null) return { x: 0, y: 0 };
  const length = Math.hypot(pull.dx, pull.dy);
  if (length === 0) return { x: 0, y: 0 };
  const reach = (Math.min(length, MAX_PULL) / MAX_PULL) * HAND_TRAVEL;
  return { x: (pull.dx / length) * reach, y: (pull.dy / length) * reach };
};

const STEP = 2;

const sampled = (view: SnowView): string[] => {
  const points: string[] = [];
  for (let x = -BLEED; x <= ARENA_WIDTH + BLEED; x += STEP) {
    points.push(`${x},${(ARENA_Y + surfaceY(view.frame, x)).toFixed(2)}`);
  }
  return points;
};

/** The snow as a closed filled shape: the same surface the ball rolls on, mound included. */
export const groundPath = (view: SnowView): string =>
  `M${-BLEED},${STAGE.height + 4} L${sampled(view).join(" L")} L${ARENA_WIDTH + BLEED},${STAGE.height + 4} Z`;

/** Only the top edge of the snow, for the highlight line. */
export const groundEdge = (view: SnowView): string => `M${sampled(view).join(" L")}`;

/** Soft hills behind the arena: they never change. */
export const hillPath = (base: number, rise: number, period: number, shift: number): string => {
  const points: string[] = [];
  for (let x = -BLEED; x <= ARENA_WIDTH + BLEED; x += STEP) {
    points.push(`${x},${(base + rise * Math.sin(x / period + shift)).toFixed(2)}`);
  }
  return `M${-BLEED},${STAGE.height} L${points.join(" L")} L${ARENA_WIDTH + BLEED},${STAGE.height} Z`;
};

export const healthShare = (health: number): number => Math.min(1, Math.max(0, health / HEALTH));

const radToDeg = (angle: number): number => Math.round((angle * 180) / Math.PI);

/** "42 deg, 63%" for the pull in place, or null while it is too short to throw. */
export const aimReadout = (view: SnowView): string | null =>
  view.aim === null ? null : `${radToDeg(view.aim.angle)}° ${Math.round(view.aim.power * 100)}%`;

export const aimSeconds = (view: SnowView): number => Math.ceil(view.aimLeft / 60);
export const aimShare = (view: SnowView): number => Math.min(1, view.aimLeft / AIM_TICKS);

export type SnowSeatState = "open" | "won" | "lost" | "draw";

export const snowState = (view: SnowView): SnowSeatState => {
  if (view.winner !== null) return view.winner === view.you ? "won" : "lost";
  return view.draw ? "draw" : "open";
};

export const throwLabel = (view: SnowView): string =>
  fill(text.throwOf, { n: Math.min(view.throwNo + 1, MAX_THROWS * 2), total: MAX_THROWS * 2 });

/** The one line at the foot of the picture. `rival` names the other side ("Red", "Blue", "Bot" or "You"). */
export const statusText = (
  view: SnowView,
  playing: boolean,
  isBot: boolean,
  rival: string,
): string => {
  const state = snowState(view);
  if (state === "won") return text.roundWon;
  if (state === "lost") return fill(text.winsRound, { name: rival });
  if (state === "draw") return text.roundDrawn;
  if (!playing) return text.getReady;
  const last = view.last;
  if (view.stage === "beat" && last) {
    if (last.byYou) {
      if (last.end === "hit") return text.directHit;
      return last.damage > 0 ? text.splash : text.missed;
    }
    if (last.end === "hit") return fill(text.scoredHit, { name: rival });
    return fill(last.damage > 0 || last.selfDamage > 0 ? text.splashedClose : text.nameMissed, {
      name: rival,
    });
  }
  if (view.stage === "flight") return view.yourTurn ? text.away : text.incoming;
  if (isBot) return view.yourTurn ? text.botAiming : text.botWaits;
  return view.yourTurn ? text.pull : fill(seatText.aiming, { name: rival });
};

/** Where the pull gesture may start: below the health strip. */
export const pullZoneTop = (height: number): number => height * 0.25;
