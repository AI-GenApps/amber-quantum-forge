import type { Point } from "../../input/geometry";

/**
 * Aim maths, shared by every aim-and-shoot game. Everything is in the seat's own upright frame:
 * the shooter plays "up" the screen, x grows to the right and y grows downwards.
 *
 * An angle is in radians measured the way a school protractor does it: 0 points right, a quarter
 * turn points straight up, counter-clockwise is positive. Power is a fraction from 0 to 1.
 */
export interface AimInput {
  /** Radians, 0 = right, PI/2 = straight up. */
  readonly angle: number;
  /** 0 = no shot, 1 = full power. */
  readonly power: number;
}

export interface AimLimits {
  readonly minAngle: number;
  readonly maxAngle: number;
}

export const DEFAULT_AIM_LIMITS: AimLimits = { minAngle: Math.PI * 0.05, maxAngle: Math.PI * 0.95 };

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export const degToRad = (degrees: number): number => (degrees * Math.PI) / 180;
export const radToDeg = (radians: number): number => (radians * 180) / Math.PI;

/** Unit direction on screen for an angle (y points down, so "up" is negative y). */
export const angleToDirection = (angle: number): Point => ({
  x: Math.cos(angle),
  y: -Math.sin(angle),
});

/** The angle of a screen-space vector, the inverse of `angleToDirection`. */
export const directionToAngle = (vector: Point): number => Math.atan2(-vector.y, vector.x);

export const clampAim = (aim: AimInput, limits: AimLimits = DEFAULT_AIM_LIMITS): AimInput => ({
  angle: clamp(aim.angle, limits.minAngle, limits.maxAngle),
  power: clamp(aim.power, 0, 1),
});

/** Launch velocity (screen units per second) for an aim and the speed at full power. */
export const aimVelocity = (aim: AimInput, maxSpeed: number): Point => {
  const direction = angleToDirection(aim.angle);
  const speed = clamp(aim.power, 0, 1) * maxSpeed;
  return { x: direction.x * speed, y: direction.y * speed };
};

export interface DragAimConfig {
  /** Drag length that gives full power. */
  readonly maxPull: number;
  /** Shorter drags count as a cancelled shot (power 0). */
  readonly minPull?: number;
  readonly limits?: AimLimits;
  /**
   * "slingshot": pull back from the anchor and the shot flies the opposite way.
   * "direct": drag towards the target and the shot flies that way.
   */
  readonly style?: "slingshot" | "direct";
}

export interface DragAim extends AimInput {
  /** Drag length in screen units. */
  readonly pull: number;
  /** False while the drag is shorter than `minPull`: release then cancels the shot. */
  readonly armed: boolean;
}

/** Turns a drag from `anchor` to `pointer` into an aim. */
export const dragToAim = (anchor: Point, pointer: Point, config: DragAimConfig): DragAim => {
  if (!(config.maxPull > 0)) throw new Error(`dragToAim: maxPull must be positive`);
  const limits = config.limits ?? DEFAULT_AIM_LIMITS;
  const sign = config.style === "direct" ? -1 : 1;
  const vector = { x: sign * (anchor.x - pointer.x), y: sign * (anchor.y - pointer.y) };
  const pull = Math.hypot(vector.x, vector.y);
  const armed = pull >= (config.minPull ?? 0) && pull > 0;
  const raw = armed ? directionToAngle(vector) : (limits.minAngle + limits.maxAngle) / 2;
  const clamped = clampAim({ angle: raw, power: armed ? pull / config.maxPull : 0 }, limits);
  return { ...clamped, pull, armed };
};

/** Nudges an aim by fixed steps (the plus and minus buttons) and keeps it inside the limits. */
export const nudgeAim = (
  aim: AimInput,
  step: { readonly dAngle?: number; readonly dPower?: number },
  limits: AimLimits = DEFAULT_AIM_LIMITS,
): AimInput =>
  clampAim(
    { angle: aim.angle + (step.dAngle ?? 0), power: aim.power + (step.dPower ?? 0) },
    limits,
  );

/** Rounds a value to the nearest multiple of `increment`. */
export const snapTo = (value: number, increment: number): number => {
  if (!(increment > 0)) throw new Error(`snapTo: increment must be positive`);
  return Math.round(value / increment) * increment;
};

/** The angle as whole degrees for a read-out. */
export const angleLabel = (angle: number): string => `${Math.round(radToDeg(angle))}°`;

/** The power as a whole percentage for a read-out. */
export const powerLabel = (power: number): string => `${Math.round(clamp(power, 0, 1) * 100)}%`;
