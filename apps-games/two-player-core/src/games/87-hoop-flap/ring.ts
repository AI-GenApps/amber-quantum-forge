import type { Rng } from "@web-games/kit";
import {
  BALL_RADIUS,
  COURT_W,
  MIN_SPOT_DISTANCE,
  SPOT_COUNT,
  SPOT_X,
  SPOT_Y,
  type Spot,
  STEPS_PER_SECOND,
  SWAY_AMPLITUDE,
  SWAY_FROM,
  SWAY_RATE,
} from "./types";

const distance = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.y - b.y);

const drawSpot = (rng: Rng): Spot => ({
  x: Math.round(rng.float(SPOT_X[0], SPOT_X[1])),
  y: Math.round(rng.float(SPOT_Y[0], SPOT_Y[1])),
});

/**
 * The ring sequence for the round: seeded spots, each at least 120 pt from the one before. A spot
 * that is too close is drawn again; after 24 failed draws the spot goes to the far side of the
 * court (at least 126 pt across from any x), which always clears the distance.
 */
export const generateSpots = (rng: Rng, count: number = SPOT_COUNT): readonly Spot[] => {
  const spots: Spot[] = [];
  for (let i = 0; i < count; i += 1) {
    const previous = spots[i - 1];
    let spot = drawSpot(rng);
    for (
      let attempt = 0;
      attempt < 24 && previous && distance(spot, previous) < MIN_SPOT_DISTANCE;
      attempt += 1
    ) {
      spot = drawSpot(rng);
    }
    if (previous && distance(spot, previous) < MIN_SPOT_DISTANCE) {
      const far = previous.x < COURT_W / 2 ? SPOT_X[1] : SPOT_X[0];
      spot = { x: Math.round(far), y: spot.y };
    }
    spots.push(spot);
  }
  return spots;
};

/** The ring's x `ageSteps` after it appeared: still at the spot, or swaying once `baskets` reaches 3. */
export const ringX = (baseX: number, ageSteps: number, baskets: number): number =>
  baskets >= SWAY_FROM
    ? baseX + SWAY_AMPLITUDE * Math.sin((SWAY_RATE * ageSteps) / STEPS_PER_SECOND)
    : baseX;

/** Where the side walls turn a ball drifting from `x` at speed `vx` for `seconds`. */
export const driftX = (x: number, vx: number, seconds: number): number => {
  const lo = BALL_RADIUS;
  const span = COURT_W - 2 * BALL_RADIUS;
  const period = 2 * span;
  const unfolded = (((x - lo + vx * seconds) % period) + period) % period;
  return lo + (unfolded <= span ? unfolded : period - unfolded);
};
