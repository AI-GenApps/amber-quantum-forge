import type { TopConfig } from "../8-putt-shot/types";
import { MINI_GOLF_COURSES } from "./courses";

/** Game 75 as a configuration of the putt engine: top-down, pull to hit, a point per hole won. */
export const MINI_GOLF_CONFIG: TopConfig = {
  id: "75-mini-golf",
  plane: "top",
  input: "pull",
  scoring: "hole-points",
  matchHoles: 9,
  suddenDeath: 3,
  maxTries: 6,
  missStrokes: 7,
  earlyLead: 2,
  beatTicks: 30,
  angleLimits: null,
  physics: {
    maxSpeed: 120,
    friction: 28,
    restSpeed: 2,
    wallRestitution: 0.7,
    bumperRestitution: 0.9,
    sandFactor: 3,
    holeRadius: 3.6,
    holeSpeed: 70,
  },
  courses: MINI_GOLF_COURSES,
};
