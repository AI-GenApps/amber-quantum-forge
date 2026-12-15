import type { Rng } from "@web-games/kit";
import type { BotLevel } from "../../bot/types";
import { clamp } from "../../kits/aim/aim";
import {
  choose,
  createChooser,
  HOLED_SCORE,
  mostRobust,
  type Planned,
  type Rated,
  range,
  rate,
} from "./bot-plan";
import { simulateShot } from "./flight";
import { clearLine, inSand } from "./top-course";
import type { PuttView, Shot, TopConfig, TopCourse } from "./types";

/** Directions and powers tried per level: coarse grid sizes. */
const GRID = {
  1: { dirs: 24, powers: 6 },
  2: { dirs: 36, powers: 8 },
  3: { dirs: 36, powers: 8 },
} as const;
/** The easy bot picks a random one of its ten best strokes 30% of the time. */
const CHOOSER = createChooser(0.3);
const MIN_POWER = 0.25;
const FINE_POWER = 0.08;
/** The medium bot judges the gate's position to within this many steps. */
const GATE_SLACK = 15;
/** The hard bot likes a lie with a clear, short second stroke. */
const CLEAR_BONUS = 25;
const SAND_PENALTY = 6;

/**
 * Plans a top-plane stroke by flying candidate directions and powers through the core's own roll
 * (walls, bumpers, sand and gate included, so bank shots come out of the search). The easy bot
 * ignores the gate, the medium bot times it roughly, the hard bot exactly and also prefers a lie
 * that leaves a clear next stroke. `releaseAt` is the step at which the stroke will be hit.
 */
export const planTop = (
  config: TopConfig,
  view: PuttView,
  rng: Rng,
  level: BotLevel,
  releaseAt: number,
): Planned => {
  const course = view.course as TopCourse;
  const seen: TopCourse = level === 1 ? { ...course, gate: null } : course;
  const start = releaseAt + (level === 2 ? rng.range(-GATE_SLACK, GATE_SLACK) : 0);
  const from = view.balls[view.you];
  const flyShot = (shot: Shot): Rated => {
    const result = simulateShot(config, seen, from, shot, start);
    const holed = result.end === "holed";
    let score = HOLED_SCORE;
    if (!holed) {
      score = -Math.hypot(result.pos.x - course.hole.x, result.pos.y - course.hole.y);
      if (level === 3) {
        score += clearLine(course, result.pos) ? CLEAR_BONUS : 0;
        score -= inSand(course, result.pos.x, result.pos.y) ? SAND_PENALTY : 0;
      }
    }
    return { shot, holed, score, end: result.pos };
  };
  const { dirs, powers } = GRID[level];
  const turn = (2 * Math.PI) / dirs;
  const coarse = rate(
    range(0, 2 * Math.PI - turn, dirs).flatMap((angle) =>
      range(MIN_POWER, 1, powers).map((power) => ({ angle, power })),
    ),
    flyShot,
  );
  const first = coarse[0] as Rated;
  let ranked: readonly Rated[] = coarse;
  if (level !== 1) {
    const { angle, power } = first.shot;
    const grid = range(angle - turn / 2, angle + turn / 2, 9).map((a) =>
      range(power - FINE_POWER, power + FINE_POWER, 5).map((p) =>
        flyShot({ angle: a, power: clamp(p, MIN_POWER, 1) }),
      ),
    );
    ranked = [mostRobust(grid)];
  }
  const shot = choose(CHOOSER, ranked, level, rng);
  return { shot, predicted: flyShot(shot).end };
};
