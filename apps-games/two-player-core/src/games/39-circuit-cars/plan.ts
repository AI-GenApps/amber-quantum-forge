import { CAR_TUNING, type CarTuning } from "./constants";
import { arcBetween, frameAt, pointAt, S_BOTTOM, S_LEFT, S_RIGHT, S_TOP } from "./track";
import type { RaceView } from "./types";

const wrapAngle = (a: number): number => {
  let r = a;
  while (r > Math.PI) r -= 2 * Math.PI;
  while (r <= -Math.PI) r += 2 * Math.PI;
  return r;
};

/** Whether arc length s lies on one of the two half circles. */
export const inCurve = (s: number): boolean => {
  const a = ((s % S_LEFT) + S_LEFT) % S_LEFT;
  return (a >= S_TOP && a < S_RIGHT) || (a >= S_BOTTOM && a < S_LEFT);
};

export interface Aim {
  /** The heading to steer toward (radians, the seat's frame), and the throttle to use. */
  readonly heading: number;
  readonly throttle: number;
}

/** A rival this close and level with the car, that the level-3 bot bumps. */
const PASS_RANGE = 16;
const PASS_WIDTH = 6.5;
const BUMP_RANGE = 9;
const BUMP_ALONGSIDE = 7;

/**
 * Where a waypoint follower steers: the racing line a look-ahead in front of the car (the inside
 * line in curves for the hard bot), with the throttle eased for the bend ahead and for being
 * turned away from the line. A hard bot heads for a rival alongside.
 */
export const aimFor = (view: RaceView, tune: CarTuning): Aim => {
  const me = view.me;
  const frame = frameAt(me.x, me.y);
  const look = tune.look + 0.25 * me.speed;
  const ahead = frame.s + look;
  const wide = frame.lateral < -3.5 ? 1.5 : 0;
  const rivalFrame = frameAt(view.rival.x, view.rival.y);
  const gapAhead = arcBetween(frame.s, rivalFrame.s);
  let lateral = inCurve(ahead) ? tune.line + wide : 0;
  // a slower car ahead in the same lane: take the clear side of it
  if (
    tune.passes &&
    gapAhead > 0 &&
    gapAhead < PASS_RANGE &&
    Math.abs(rivalFrame.lateral - frame.lateral) < PASS_WIDTH
  ) {
    lateral =
      rivalFrame.lateral >= 0 ? rivalFrame.lateral - PASS_WIDTH : rivalFrame.lateral + PASS_WIDTH;
    lateral = Math.max(-4.5, Math.min(4.5, lateral));
  }
  const target = pointAt(ahead, lateral);
  let heading = Math.atan2(target.y - me.y, target.x - me.x);
  if (tune.bumps) {
    const dx = view.rival.x - me.x;
    const dy = view.rival.y - me.y;
    const along = arcBetween(frame.s, frameAt(view.rival.x, view.rival.y).s);
    // only a rival on the outside: driving into it pushes it off the line
    const outside = frameAt(view.rival.x, view.rival.y).lateral > frame.lateral;
    if (
      outside &&
      inCurve(frame.s) &&
      me.speed > view.rival.speed + 2 &&
      Math.hypot(dx, dy) < BUMP_RANGE &&
      Math.abs(along) < BUMP_ALONGSIDE
    ) {
      heading = Math.atan2(dy, dx);
    }
  }
  const bend = Math.abs(
    wrapAngle(pointAt(frame.s + 1.5 * look).heading - pointAt(frame.s).heading),
  );
  const turned = Math.abs(wrapAngle(heading - me.heading));
  const eased =
    1 - tune.ease * Math.min(1, bend / Math.PI) - 0.25 * Math.min(1, turned / (Math.PI / 2));
  const throttle = tune.cap * Math.max(tune.floor, Math.min(1, eased));
  return { heading, throttle };
};

export const tuningFor = (level: 1 | 2 | 3): CarTuning => CAR_TUNING[level];
