import type { SpinnerView } from "@web-games/two-player-core/games/29-spinner-bowl";
import { BOWL_RADIUS } from "@web-games/two-player-core/games/29-spinner-bowl";
import { text } from "./messages";

export const SEAT_COLOUR = { p1: "#FF6B57", p2: "#4F9DFF" } as const;

/** The drawing space in bowl units: the bowl, a ring pad above and below it, a little table around. */
const STAGE = { x: -84, y: -96, width: 168, height: 192 } as const;
export const STAGE_BOX = `${STAGE.x} ${STAGE.y} ${STAGE.width} ${STAGE.height}`;
/** Pixels of drag for a full stick, as the rules say. */
export const STICK_RADIUS = 36;
/** Pixels kept under the drawing for the hint, so it never covers the near ring pad. */
export const HINT_BAND = 36;
/** Where the ring pads outside the bowl sit (centre, bowl units). */
export const PAD_AT = 86;
/** Steps a bump puff and a fall splash stay on screen. */
export const PUFF_STEPS = 18;
export const SPLASH_STEPS = 40;

export interface Body {
  readonly x: number;
  readonly y: number;
}

/** A body in the seat's frame (world y grows up) as a point in the drawing space (y grows down). */
export const toStage = (body: Body): Body => ({ x: body.x, y: -body.y });

/** Pixels per bowl unit once the drawing is fitted into the seat region. */
export const pixelsPerUnit = (size: { width: number; height: number }): number =>
  Math.min(size.width / STAGE.width, size.height / STAGE.height);

/** A bowl-unit point as a pixel in the seat region, for sounds and particles. */
export const toPixels = (body: Body, size: { width: number; height: number }): Body => {
  const scale = pixelsPerUnit(size);
  const at = toStage(body);
  return { x: size.width / 2 + at.x * scale, y: size.height / 2 + at.y * scale };
};

export const fromCentre = (body: Body): number => Math.hypot(body.x, body.y);

/** Units between a spinner's centre and the rim (negative once it is over the edge). */
export const rimGap = (body: Body, radius: number): number => radius - fromCentre(body);

/** The turn of a top: a steady spin from the step count, still when motion is reduced. */
export const spinAngle = (tick: number, still: boolean): number => (still ? 0 : (tick * 13) % 360);

/** How small a spinner that is over the rim looks: it drops away from the viewer. */
export const fallScale = (body: Body, radius: number): number => {
  const over = fromCentre(body) - radius;
  return over <= 0 ? 1 : Math.max(0.35, 1 - over / 14);
};

export const squeezing = (radius: number): boolean => radius < BOWL_RADIUS - 0.05;

export type Tone = "idle" | "won" | "lost";

export const labelOf = (
  view: SpinnerView,
  seat: "p1" | "p2",
  phase: string,
  isBot: boolean,
): { text: string; tone: Tone } => {
  if (view.winner === seat) return { text: text.spinning, tone: "won" };
  if (view.winner === "draw") return { text: text.bothFell, tone: "idle" };
  if (view.winner !== null) return { text: text.overRim, tone: "lost" };
  if (phase === "countdown") return { text: text.getReady, tone: "idle" };
  return { text: isBot ? text.botSteers : text.drag, tone: "idle" };
};
