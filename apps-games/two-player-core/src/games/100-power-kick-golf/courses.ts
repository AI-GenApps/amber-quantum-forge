import { makeSideCourse } from "../8-putt-shot/side-course";
import type { SideCourse } from "../8-putt-shot/types";

/**
 * The six holes of Power Kick Golf, in play order: holes 1 to 5 are the match (a flat pitch, a
 * rise, a dip, a plateau and a half-pipe valley) and hole 6 is kept for sudden death. The tee is
 * at x = 12 and every cup sits 40 to 100 units from it.
 */
export const POWER_KICK_COURSES: readonly SideCourse[] = [
  makeSideCourse({
    name: "Flat Pitch",
    tee: 12,
    cup: 52,
    controls: [
      [0, 58],
      [160, 58],
    ],
  }),
  makeSideCourse({
    name: "Gentle Rise",
    tee: 12,
    cup: 80,
    controls: [
      [0, 58],
      [30, 58],
      [48, 50],
      [160, 50],
    ],
  }),
  makeSideCourse({
    name: "Sunken Lane",
    tee: 12,
    cup: 96,
    controls: [
      [0, 56],
      [28, 56],
      [46, 64],
      [64, 56],
      [160, 56],
    ],
  }),
  makeSideCourse({
    name: "Hilltop",
    tee: 12,
    cup: 60,
    controls: [
      [0, 58],
      [26, 58],
      [38, 46],
      [70, 46],
      [84, 58],
      [160, 58],
    ],
  }),
  makeSideCourse({
    name: "Half-Pipe",
    tee: 12,
    cup: 108,
    controls: [
      [0, 46],
      [24, 46],
      [44, 68],
      [76, 68],
      [96, 46],
      [160, 46],
    ],
  }),
  makeSideCourse({
    name: "Green Swell",
    tee: 12,
    cup: 108,
    controls: [
      [0, 58],
      [40, 58],
      [56, 50],
      [72, 58],
      [160, 58],
    ],
  }),
];
