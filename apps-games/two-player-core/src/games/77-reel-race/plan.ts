import {
  aimAngle,
  BIG_NEED,
  CAST_SPEED,
  HALF_WIDTH,
  HOOK_RADIUS,
  JELLY_RADIUS,
  radiusOf,
  reachOf,
  SMALL_NEED,
} from "./pond";
import type { Jelly, ReelView } from "./types";

/** The fastest a bot casts after the aim phase starts: the 8-step reaction floor. */
export const FLOOR_TICKS = 8;
/** One full swing is about 86 steps; the bot looks at every release step in it. */
export const WINDOW_TICKS = 88;

export interface Cast {
  /** Steps from now to the tap. */
  readonly k: number;
  /** The first thing the planned line meets. */
  readonly meets: "fish" | "jelly";
  readonly big: boolean;
  /** Steps of flight until the contact. */
  readonly flight: number;
  /** Fish that stay on the line and need pulls; 0 for a jellyfish. */
  readonly need: number;
}

/** A jellyfish after `s` steps: it drifts and turns round at the walls. */
const jellyAt = (jelly: Jelly, s: number): number => {
  const span = HALF_WIDTH - JELLY_RADIUS;
  const period = 4 * span;
  const raw = (((jelly.x + span + (jelly.vx / 60) * s) % period) + period) % period;
  return raw <= 2 * span ? raw - span : 3 * span - raw;
};

const meet = (
  view: ReelView,
  k: number,
  angle: number,
  blind: boolean,
  spread: number,
): Cast | null => {
  const reach = reachOf(angle);
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  for (let s = 1; s * CAST_SPEED < reach + CAST_SPEED; s += 1) {
    const r = s * CAST_SPEED;
    const x = r * sin;
    const y = r * cos;
    const later = k + s;
    for (const jelly of blind ? [] : view.jelly) {
      if (
        Math.hypot(x - jellyAt(jelly, later), y - jelly.y) <=
        JELLY_RADIUS + HOOK_RADIUS + r * spread
      ) {
        return { k, meets: "jelly", big: false, flight: s, need: 0 };
      }
    }
    for (const fish of view.fish) {
      const fx = fish.x + (fish.vx / 60) * later;
      if (Math.hypot(x - fx, y - fish.y) <= radiusOf(fish) + HOOK_RADIUS) {
        return {
          k,
          meets: "fish",
          big: fish.big,
          flight: s,
          need: fish.big ? BIG_NEED : SMALL_NEED,
        };
      }
    }
  }
  return null;
};

/**
 * Every release step in the next swing, with what the line would meet. `bias` is the bot's aiming
 * error in radians: it believes the swing is that far off, so its cast misses by as much. A
 * `blind` bot does not look for jellyfish on the line; a careful one keeps clear of them by the
 * width its aiming error opens up at that distance (`spread` is the tangent of the error angle).
 */
export const castOptions = (view: ReelView, bias: number, blind: boolean, spread = 0): Cast[] => {
  const out: Cast[] = [];
  for (let k = FLOOR_TICKS; k < FLOOR_TICKS + WINDOW_TICKS; k += 1) {
    const cast = meet(view, k, aimAngle(view.tick + k, view.swing) + bias, blind, spread);
    if (cast !== null) out.push(cast);
  }
  return out;
};
