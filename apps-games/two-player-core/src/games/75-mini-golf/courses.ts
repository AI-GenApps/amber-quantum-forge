import { makeTopCourse } from "../8-putt-shot/top-course";
import type { Gate, TopCourse } from "../8-putt-shot/types";

/** One full cycle of a sliding gate takes 2.4 s. */
const GATE_PERIOD = 144;
const gate = (y: number, minX: number, maxX: number, halfWidth = 14): Gate => ({
  y,
  halfWidth,
  thickness: 3,
  minX,
  maxX,
  period: GATE_PERIOD,
});

/**
 * The twelve holes of Mini Golf, in play order: holes 1 to 9 are the match and holes 10 to 12 are
 * kept for sudden death. A hole is 100 wide and 160 high with the tee at the bottom. Walls are
 * segments, bumpers are round, sand slows the ball and the gate (from hole 7) slides across.
 * The round seed only picks the left-right mirror image of each hole.
 */
export const MINI_GOLF_COURSES: readonly TopCourse[] = [
  makeTopCourse({ name: "Open Lawn", tee: { x: 50, y: 144 }, hole: { x: 50, y: 26 } }),
  makeTopCourse({ name: "Side Pocket", tee: { x: 24, y: 144 }, hole: { x: 76, y: 26 } }),
  makeTopCourse({
    name: "Round Pillar",
    tee: { x: 50, y: 144 },
    hole: { x: 50, y: 24 },
    bumpers: [[50, 84, 9]],
  }),
  makeTopCourse({
    name: "Dog-leg",
    tee: { x: 22, y: 144 },
    hole: { x: 22, y: 26 },
    walls: [[0, 86, 62, 86]],
  }),
  makeTopCourse({
    name: "Sand Band",
    tee: { x: 50, y: 144 },
    hole: { x: 50, y: 24 },
    sand: [[0, 66, 100, 28]],
  }),
  makeTopCourse({
    name: "Pinball",
    tee: { x: 50, y: 144 },
    hole: { x: 50, y: 24 },
    bumpers: [
      [30, 96, 7],
      [70, 96, 7],
      [50, 62, 7],
    ],
    sand: [[38, 112, 24, 12]],
  }),
  makeTopCourse({
    name: "Sliding Gate",
    tee: { x: 50, y: 144 },
    hole: { x: 50, y: 24 },
    gate: gate(84, 18, 82),
  }),
  makeTopCourse({
    name: "Zig-zag",
    tee: { x: 20, y: 144 },
    hole: { x: 20, y: 28 },
    walls: [
      [0, 110, 66, 110],
      [34, 70, 100, 70],
    ],
  }),
  makeTopCourse({
    name: "Bumper Garden",
    tee: { x: 50, y: 144 },
    hole: { x: 50, y: 22 },
    gate: gate(104, 20, 80),
    bumpers: [
      [38, 46, 6],
      [62, 46, 6],
      [26, 74, 6],
      [74, 74, 6],
    ],
    sand: [[30, 120, 40, 10]],
  }),
  makeTopCourse({
    name: "Slalom",
    tee: { x: 20, y: 144 },
    hole: { x: 50, y: 24 },
    walls: [
      [0, 116, 64, 116],
      [36, 80, 100, 80],
      [0, 48, 40, 48],
    ],
  }),
  makeTopCourse({
    name: "Sand Gate",
    tee: { x: 50, y: 144 },
    hole: { x: 50, y: 24 },
    gate: gate(92, 20, 80),
    sand: [[0, 48, 100, 22]],
  }),
  makeTopCourse({
    name: "Bank Channel",
    tee: { x: 20, y: 144 },
    hole: { x: 80, y: 26 },
    walls: [[40, 50, 40, 124]],
    bumpers: [[70, 80, 7]],
  }),
];
