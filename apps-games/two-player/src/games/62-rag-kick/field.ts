import type { Point, Seat, Size } from "@web-games/two-player-core";
import { FIELD_H, FIELD_W } from "@web-games/two-player-core/games/62-rag-kick";

export const SEAT_COLOUR: Readonly<Record<Seat, string>> = { p1: "#ff6b57", p2: "#4f9dff" };
export const SEAT_PALE: Readonly<Record<Seat, string>> = { p1: "#ffd0c8", p2: "#cfe3ff" };
export const rivalOf = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

/** Room around the field in world units: past each end line, the grass under the ground, the sky above. */
export const PAD_END = 8;
export const GRASS = 14;
export const SKY = 8;

/**
 * The picture of the field for one seat. The world is drawn with x (along the field) up the screen
 * and y (height) to the right, so the ground is the left edge: a quarter-turned side view. `matrix`
 * puts world units straight into the region's pixels.
 */
export interface FieldFrame {
  /** Pixels per world unit. */
  readonly scale: number;
  readonly matrix: string;
  readonly width: number;
  readonly height: number;
  /** Where the ground line and the own end line sit in pixels. */
  readonly groundX: number;
  readonly endY: number;
}

export const frameFor = ({ width, height }: Size): FieldFrame => {
  const long = FIELD_W + PAD_END * 2;
  const wide = FIELD_H + GRASS + SKY;
  const scale = Math.max(0.5, Math.min(height / long, width / wide));
  const left = (width - wide * scale) / 2;
  const top = (height - long * scale) / 2;
  const groundX = left + GRASS * scale;
  const endY = top + (FIELD_W + PAD_END) * scale;
  return {
    scale,
    matrix: `matrix(0 ${-scale} ${scale} 0 ${groundX} ${endY})`,
    width,
    height,
    groundX,
    endY,
  };
};

/** A world point (x along the field, y up from the ground) as pixels in the seat's region. */
export const toPixel = (frame: FieldFrame, at: Point): Point => ({
  x: frame.groundX + at.y * frame.scale,
  y: frame.endY - at.x * frame.scale,
});

/** Which way a tap hops: the upper half of the seat's region is toward the rival (forward). */
export const dirOf = (point: Point, height: number): 1 | -1 => (point.y < height / 2 ? 1 : -1);
