import { PUTT_SHOT_COURSES } from "./courses";
import type { SideConfig } from "./types";

/** Game 8 as a configuration of the putt engine: side-on, pull to hit, fewest strokes. */
export const PUTT_SHOT_CONFIG: SideConfig = {
  id: "8-putt-shot",
  plane: "side",
  input: "pull",
  scoring: "strokes",
  matchHoles: 5,
  suddenDeath: 2,
  maxTries: 3,
  missStrokes: 4,
  earlyLead: 0,
  beatTicks: 36,
  angleLimits: { min: 10, max: 80 },
  physics: {
    maxSpeed: 80,
    gravity: 50,
    restitution: 0.45,
    friction: 14,
    restSpeed: 2,
    cupReach: 2.6,
    cupSpeed: 40,
  },
  courses: PUTT_SHOT_COURSES,
};
