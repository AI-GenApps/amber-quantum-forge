import { clamp, degToRad } from "../../kits/aim/aim";
import { CHARGE_TICKS, DEFAULT_ANGLE_DEG, FINGER_RADIUS, PULL_MAX, PULL_MIN } from "./constants";
import type { AimVector, PuttConfig, Shot } from "./types";

const clampAngle = (config: PuttConfig, angle: number): number =>
  config.angleLimits === null
    ? angle
    : clamp(angle, degToRad(config.angleLimits.min), degToRad(config.angleLimits.max));

/** Charge meter 0 to 1 after `held` steps of a press: it ping-pongs, `CHARGE_TICKS` each way. */
export const chargeAt = (held: number): number => {
  const phase = ((held % (2 * CHARGE_TICKS)) + 2 * CHARGE_TICKS) % (2 * CHARGE_TICKS);
  return (phase <= CHARGE_TICKS ? phase : 2 * CHARGE_TICKS - phase) / CHARGE_TICKS;
};

/** The shot a pull makes: it flies opposite to the pull; null while the pull is too short. */
export const pullShot = (config: PuttConfig, aim: AimVector): Shot | null => {
  const length = Math.hypot(aim.dx, aim.dy);
  if (length < PULL_MIN) return null;
  return {
    angle: clampAngle(config, Math.atan2(aim.dy, -aim.dx)),
    power: Math.min(1, length / PULL_MAX),
  };
};

/** The angle a finger at `aim` (relative to the ball) points; 45 degrees before it has moved. */
export const fingerAngle = (config: PuttConfig, aim: AimVector | null): number =>
  clampAngle(config, aim === null ? degToRad(DEFAULT_ANGLE_DEG) : Math.atan2(-aim.dy, aim.dx));

/** The pull or finger offset that makes `shot`: what a bot sends as its `aim` action. */
export const aimFor = (config: PuttConfig, shot: Shot): AimVector =>
  config.input === "pull"
    ? {
        dx: -Math.cos(shot.angle) * shot.power * PULL_MAX,
        dy: Math.sin(shot.angle) * shot.power * PULL_MAX,
      }
    : { dx: Math.cos(shot.angle) * FINGER_RADIUS, dy: -Math.sin(shot.angle) * FINGER_RADIUS };
