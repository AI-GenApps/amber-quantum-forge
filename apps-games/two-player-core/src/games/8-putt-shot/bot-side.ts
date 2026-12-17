import type { Rng } from "@web-games/kit";
import type { BotLevel } from "../../bot/types";
import { clamp, degToRad } from "../../kits/aim/aim";
import {
  choose,
  createChooser,
  HOLED_SCORE,
  mostRobust,
  OUT_SCORE,
  type Planned,
  type Rated,
  range,
  rate,
} from "./bot-plan";
import { simulateShot } from "./flight";
import type { PuttView, Shot, SideConfig, SideCourse } from "./types";

/** The easy bot picks a random one of its ten best shots a quarter of the time. */
const CHOOSER = createChooser(0.25);
const FINE_ANGLE = degToRad(3);
const FINE_POWER = 0.06;
const MIN_POWER = 0.2;
/** Coarse grid size (angles and powers) per level. */
const GRID_STEPS = { 1: 9, 2: 11, 3: 13 } as const;
/** The hard bot refines its best two coarse shots, the medium bot its best one. */
const REFINED = { 1: 0, 2: 1, 3: 2 } as const;

/**
 * Plans a side-plane shot by flying candidates through the core's own flight: a coarse grid, then
 * (medium and hard) a fine grid around the best one, keeping the shot with the most room for error.
 * `shift` moves the target along the ground (the hard bot's correction after a miss).
 */
export const planSide = (
  config: SideConfig,
  view: PuttView,
  rng: Rng,
  level: BotLevel,
  shift: number,
): Planned => {
  const course = view.course as SideCourse;
  const from = view.balls[view.you];
  const limits = config.angleLimits ?? { min: 10, max: 80 };
  const flyShot = (shot: Shot): Rated => {
    const result = simulateShot(config, course, from, shot, view.tick);
    const holed = result.end === "holed";
    const miss = Math.abs(result.pos.x - (course.cup + shift));
    return {
      shot,
      holed,
      end: result.pos,
      score: holed ? HOLED_SCORE : result.end === "out" ? OUT_SCORE : -miss,
    };
  };
  const steps = GRID_STEPS[level];
  const angles = range(degToRad(limits.min), degToRad(limits.max), steps);
  const powers = range(MIN_POWER, 1, steps);
  const coarse = rate(
    angles.flatMap((angle) => powers.map((power) => ({ angle, power }))),
    flyShot,
  );
  let ranked: readonly Rated[] = coarse;
  if (level !== 1) {
    const fine = coarse.slice(0, REFINED[level]).map(({ shot: { angle, power } }) => {
      const fineAngles = range(angle - FINE_ANGLE, angle + FINE_ANGLE, 5).map((a) =>
        clamp(a, degToRad(limits.min), degToRad(limits.max)),
      );
      const finePowers = range(power - FINE_POWER, power + FINE_POWER, 5).map((p) =>
        clamp(p, MIN_POWER, 1),
      );
      return mostRobust(
        fineAngles.map((a) => finePowers.map((p) => flyShot({ angle: a, power: p }))),
      );
    });
    ranked = fine.sort((a, b) => b.score - a.score).slice(0, 1);
  }
  const shot = choose(CHOOSER, ranked, level, rng);
  return { shot, predicted: flyShot(shot).end };
};
