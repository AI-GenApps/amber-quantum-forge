import type { SideConfig } from "../8-putt-shot/types";
import { POWER_KICK_COURSES } from "./courses";

/** Game 100 as a configuration of the putt engine: side-on, angle and charge, points per kick. */
export const POWER_KICK_CONFIG: SideConfig = {
  id: "100-power-kick-golf",
  plane: "side",
  input: "angle-power",
  scoring: "kick-points",
  matchHoles: 5,
  suddenDeath: 1,
  maxTries: 3,
  missStrokes: 4,
  earlyLead: 0,
  beatTicks: 36,
  angleLimits: { min: 15, max: 75 },
  physics: {
    maxSpeed: 85,
    gravity: 62,
    restitution: 0.55,
    friction: 12,
    restSpeed: 2,
    cupReach: 4,
    cupSpeed: 45,
  },
  courses: POWER_KICK_COURSES,
};
