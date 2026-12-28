import type { Size } from "@web-games/two-player-core";

/** Notches from the centre mark to either end line (the core's `TARGET_LEAD`, read from the view). */
const MARGIN_TOP = 52;
const MARGIN_BOTTOM = 82;

export interface RopeLayout {
  readonly width: number;
  readonly height: number;
  readonly x: number;
  /** The rival's end line (top of the seat's own frame). */
  readonly top: number;
  /** This seat's own end line (bottom of the seat's own frame). */
  readonly bottom: number;
  readonly mid: number;
}

export const ropeLayout = ({ width, height }: Size): RopeLayout => {
  const top = MARGIN_TOP;
  const bottom = Math.max(top + 40, height - MARGIN_BOTTOM);
  return { width, height, x: width / 2, top, bottom, mid: (top + bottom) / 2 };
};

/** Where the flag sits: `pull` notches toward this seat's end (positive is down), out of `target`. */
export const flagY = (layout: RopeLayout, pull: number, target: number): number => {
  const share = Math.max(-1, Math.min(1, pull / target));
  return layout.mid + share * ((layout.bottom - layout.top) / 2);
};

/** One strand of the twisted rope as a polyline path: a sine wave down the track. */
export const strandPath = (layout: RopeLayout, phase: number): string => {
  const amp = 5;
  const step = 5;
  let d = "";
  for (let y = layout.top; y <= layout.bottom; y += step) {
    const x = layout.x + amp * Math.sin(y / 5 + phase);
    d += `${d === "" ? "M" : "L"}${x.toFixed(1)} ${y}`;
  }
  return d;
};
