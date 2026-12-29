import type { Point, Seat, Size } from "@web-games/two-player-core";
import type { SushiView } from "@web-games/two-player-core/games/42-sushi-snatch";

/** The ring's centre, below the score bar so no dish of the seat's own half hides under it. */
const CENTRE_DROP = 26;
/** Finger hit radius around a dish centre, in points. */
const HIT_RADIUS = 48;
/** Drawn dish radius, in points. */
const _DISH_DRAW = 25;

export interface RingLayout {
  readonly cx: number;
  readonly cy: number;
  readonly radius: number;
  /** Distance of a dish centre from the ring centre. */
  readonly orbit: number;
}

/** The turntable in one seat's own frame: each seat sees the half of the ring on its side. */
export const ringLayout = (size: Size, online = false): RingLayout => {
  if (online) {
    const cy = (size.height - 42) / 2;
    const radius = Math.min(size.width / 2 - 14, cy - 26);
    return { cx: size.width / 2, cy, radius, orbit: radius * 0.8 };
  }
  const radius = Math.min(size.width * 0.4, size.height - CENTRE_DROP - 48);
  return { cx: size.width / 2, cy: CENTRE_DROP, radius, orbit: radius * 0.8 };
};

/** A world angle (0 to 180 is seat 1's half) as the angle in a seat's own frame. */
export const frameAngle = (seat: Seat, worldDegrees: number): number =>
  seat === "p1" ? worldDegrees : (worldDegrees + 180) % 360;

/** Where a world angle on the ring lands in a seat's own frame, at a given distance from the centre. */
export const ringPoint = (
  layout: RingLayout,
  seat: Seat,
  worldDegrees: number,
  distance: number = layout.orbit,
): Point => {
  const rad = (frameAngle(seat, worldDegrees) * Math.PI) / 180;
  return { x: layout.cx + distance * Math.cos(rad), y: layout.cy + distance * Math.sin(rad) };
};

/** The dish of the seat's own half nearest to a touch, within the finger radius, else null. */
export const pickDish = (layout: RingLayout, view: SushiView, point: Point): number | null => {
  let best: number | null = null;
  let bestDistance = HIT_RADIUS;
  for (const dish of view.dishes) {
    if (!dish.mine) continue;
    const at = ringPoint(layout, view.you, dish.angle);
    const distance = Math.hypot(at.x - point.x, at.y - point.y);
    if (distance <= bestDistance) {
      best = dish.id;
      bestDistance = distance;
    }
  }
  return best;
};

/** How far the chopsticks have reached toward an eaten dish, 0 (rest) to 1 (pinching). */
export const reach = (age: number): number => {
  if (age < 5) return age / 5;
  if (age < 9) return 1;
  if (age < 14) return 1 - (age - 9) / 5;
  return 0;
};
