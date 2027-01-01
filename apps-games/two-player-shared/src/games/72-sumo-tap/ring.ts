import type { SumoView } from "@web-games/two-player-core/games/72-sumo-tap";
import { playText } from "../messages/play";
import { text } from "./messages";

/** The ring is drawn on a 390 by 380 board that scales to the seat. */
export const SCENE = { width: 390, height: 380 } as const;
export const RING = { x: 195, y: 148, r: 86 } as const;
/** Wrestler body radius. */
export const BODY = 24;
/** The pulsing tap target at the far edge of the pad. */
export const TAP_DISC = { x: 195, y: 318, r: 26 } as const;
/** Largest push power: 15 taps in the half-second window. */
const MAX_POWER = 15;

const clamp = (value: number, low: number, high: number): number =>
  Math.max(low, Math.min(high, value));

export interface Wrestlers {
  /** Centre y of this seat's wrestler (lower) and the rival's (upper). */
  readonly mine: number;
  readonly rival: number;
  /** How far the pair has slid, -1 to 1, positive toward the rival's end. */
  readonly slide: number;
}

/**
 * The locked pair slides along the vertical axis. At lead 0 they touch on the centre mark; at the
 * ring edge the pushed wrestler has left the ring altogether.
 */
export const wrestlerY = (view: Pick<SumoView, "lead" | "edge">): Wrestlers => {
  const slide = clamp(view.lead / view.edge, -1, 1);
  const pair = RING.y - slide * (RING.r - 0.1 * BODY + 1);
  const half = BODY - 1;
  return { mine: pair + half, rival: pair - half, slide };
};

/** Share of the bar to fill for a push power. */
export const powerShare = (power: number): number => clamp(power / MAX_POWER, 0, 1);

export type Tone = "plain" | "won" | "lost";

export const labelFor = (
  view: SumoView,
  phase: string,
  isBot: boolean,
): { text: string; tone: Tone } => {
  if (view.winner !== null) {
    return view.winner === view.you
      ? { text: text.shoved, tone: "won" }
      : { text: text.pushed, tone: "lost" };
  }
  if (phase === "countdown") return { text: playText.getReady, tone: "plain" };
  return { text: isBot ? text.botTaps : text.tapAnywhere, tone: "plain" };
};
