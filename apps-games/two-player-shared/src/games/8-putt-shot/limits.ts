import {
  aimFor,
  PUTT_SHOT_CONFIG,
  type PuttConfig,
} from "@web-games/two-player-core/games/8-putt-shot";

/**
 * Two lengths the core keeps private, read back through its own `aimFor` so the view never holds a
 * second copy: the pull that is full power (seat pixels) and the guide ring of the kick input.
 */
const KICK_CONFIG: PuttConfig = { ...PUTT_SHOT_CONFIG, input: "angle-power" };

export const PULL_MAX = Math.hypot(
  aimFor(PUTT_SHOT_CONFIG, { angle: 0, power: 1 }).dx,
  aimFor(PUTT_SHOT_CONFIG, { angle: 0, power: 1 }).dy,
);
export const FINGER_RADIUS = Math.hypot(
  aimFor(KICK_CONFIG, { angle: 0, power: 0 }).dx,
  aimFor(KICK_CONFIG, { angle: 0, power: 0 }).dy,
);

/** Share of the aim time still left, 0 to 1 (`timeLeft` plus the steps used is the whole limit). */
export const timeShare = (timeLeft: number, stageAge: number): number =>
  timeLeft + stageAge <= 0 ? 0 : Math.min(1, timeLeft / (timeLeft + stageAge));
