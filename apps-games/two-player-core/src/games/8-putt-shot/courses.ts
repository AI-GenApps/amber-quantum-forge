import { makeSideCourse } from "./side-course";
import type { SideCourse } from "./types";

/**
 * The seven holes of Putt Shot, in play order: holes 1 to 5 are the match (flat and short at
 * first, a ridge to clear last) and holes 6 and 7 are kept for sudden death. The seed never
 * reorders them. The tee is at x = 12 and every cup sits 60 to 115 units from it.
 */
export const PUTT_SHOT_COURSES: readonly SideCourse[] = [
  makeSideCourse({
    name: "Meadow Opener",
    tee: 12,
    cup: 72,
    controls: [
      [0, 58],
      [160, 58],
    ],
  }),
  makeSideCourse({
    name: "Rolling Rise",
    tee: 12,
    cup: 90,
    controls: [
      [0, 58],
      [28, 58],
      [46, 50],
      [62, 58],
      [78, 56],
      [160, 56],
    ],
  }),
  makeSideCourse({
    name: "Stepping Stone",
    tee: 12,
    cup: 100,
    controls: [
      [0, 60],
      [34, 60],
      [52, 48],
      [160, 48],
    ],
  }),
  makeSideCourse({
    name: "Hollow Way",
    tee: 12,
    cup: 112,
    controls: [
      [0, 56],
      [30, 56],
      [52, 68],
      [74, 56],
      [160, 56],
    ],
  }),
  makeSideCourse({
    name: "Timber Ridge",
    tee: 12,
    cup: 108,
    controls: [
      [0, 58],
      [56, 58],
      [63, 32],
      [68, 32],
      [76, 58],
      [160, 58],
    ],
  }),
  makeSideCourse({
    name: "High Shelf",
    tee: 12,
    cup: 120,
    controls: [
      [0, 58],
      [30, 58],
      [44, 46],
      [84, 46],
      [100, 58],
      [160, 58],
    ],
  }),
  makeSideCourse({
    name: "Twin Knolls",
    tee: 12,
    cup: 125,
    controls: [
      [0, 58],
      [30, 58],
      [42, 50],
      [54, 58],
      [78, 58],
      [90, 48],
      [102, 58],
      [160, 58],
    ],
  }),
];
