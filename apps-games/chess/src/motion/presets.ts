import { type Animatable, easings, type Motion } from "@web-games/kit";
import {
  CAPTURE_FADE_MS,
  CHECK_PULSE_MS,
  FLOURISH_MS,
  scaledMs,
  slideMs,
  UNLOCK_MS,
  UNLOCK_STAGGER_MS,
} from "./timings";

export type MotionTarget = HTMLElement | SVGElement;

const animatable = (target: MotionTarget): Animatable => target;

export interface Offset {
  readonly x: number;
  readonly y: number;
}

export const slidePiece = (
  motion: Motion,
  target: MotionTarget,
  from: Offset,
  to: Offset,
  squares: number,
): Promise<void> =>
  motion.tween(
    animatable(target),
    [
      { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` },
      { transform: "translate(0px, 0px)" },
    ],
    { duration: slideMs(squares, motion.reduced) },
  );

export const fadeCaptured = (motion: Motion, target: MotionTarget): Promise<void> =>
  motion.tween(animatable(target), [{ opacity: 1 }, { opacity: 0 }], {
    duration: scaledMs(CAPTURE_FADE_MS, motion.reduced),
    easing: easings.easeIn,
  });

export const pulseCheck = async (motion: Motion, target: MotionTarget): Promise<void> => {
  if (motion.reduced) return;
  await motion.tween(
    animatable(target),
    [{ opacity: 0.25 }, { opacity: 1 }, { opacity: 0.55 }, { opacity: 1 }],
    { duration: CHECK_PULSE_MS, easing: easings.easeInOut },
  );
};

export const flourish = async (motion: Motion, target: MotionTarget): Promise<void> => {
  if (motion.reduced) return;
  await motion.tween(
    animatable(target),
    [
      { transform: "scale(0.94)", opacity: 0.4 },
      { transform: "scale(1.04)", opacity: 1 },
      { transform: "scale(1)", opacity: 1 },
    ],
    { duration: FLOURISH_MS, easing: easings.overshoot },
  );
};

export const celebrate = async (
  motion: Motion,
  targets: readonly MotionTarget[],
): Promise<void> => {
  if (motion.reduced) return;
  await Promise.all(
    targets.map((target, index) =>
      motion.tween(
        animatable(target),
        [
          { transform: "translateY(10px) scale(0.96)", opacity: 0 },
          { transform: "translateY(0px) scale(1)", opacity: 1 },
        ],
        { duration: UNLOCK_MS, delay: index * UNLOCK_STAGGER_MS, easing: easings.overshoot },
      ),
    ),
  );
};
