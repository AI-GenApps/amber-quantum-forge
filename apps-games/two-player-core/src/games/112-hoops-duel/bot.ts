import type { Rng } from "@web-games/kit";
import { createHeuristicBot, type HeuristicLevel } from "../../bot/heuristic";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { CARRY_SPEED, PLAYER_SPEED } from "./constants";
import {
  distance,
  FAR_HOOP,
  type HoopsBotLevel,
  STOP_TICKS,
  speedOfPlayer,
  spotOf,
  targetOf,
  type Vec,
} from "./plan";
import type { HoopsAction, HoopsView } from "./types";

export type { HoopsBotLevel } from "./plan";

export const HOOPS_BOT_LEVELS: LevelTable<HoopsBotLevel> = {
  1: {
    delay: 21,
    noise: 0.15,
    shootRange: Number.POSITIVE_INFINITY,
    stops: false,
    rebounds: false,
  },
  2: { delay: 12, noise: 0.07, shootRange: 40, stops: false, rebounds: false },
  3: { delay: 6, noise: 0.02, shootRange: 27, stops: true, rebounds: true },
};

/** Headings tried: 16 round the compass, and standing still. */
export const HEADINGS = 16;
/** How far ahead (seconds) a heading is judged. */
const LOOK = 0.3;
/** Steers are chosen every this many steps, like a thumb that does not twitch every frame. */
const THINK_EVERY = 4;
/** Steer commands closer than this to the last one sent are not repeated. */
const SAME = 0.12;

interface Heading {
  readonly x: number;
  readonly y: number;
}

export const headings = (): Heading[] => [
  ...Array.from({ length: HEADINGS }, (_, i) => {
    const angle = (i / HEADINGS) * 2 * Math.PI;
    return { x: Math.cos(angle), y: Math.sin(angle) };
  }),
  { x: 0, y: 0 },
];

const noiseOf = (level: BotLevel): HeuristicLevel => ({
  noise: HOOPS_BOT_LEVELS[level].noise,
  random: 0,
});

const NOISE: LevelTable<HeuristicLevel> = { 1: noiseOf(1), 2: noiseOf(2), 3: noiseOf(3) };

/** The stick for a heading in the viewer's frame (y down on screen): the stick's y is up. */
export const steerFor = (heading: Heading): HoopsAction => ({
  type: "steer",
  x: heading.x,
  y: 0 - heading.y,
});

/**
 * Bot class M: a heuristic planner. It reads the court `delay` steps late, scores 16 stick
 * headings and standing still by where they would put it a moment later, and acts only through
 * `steer` and `release`, as a thumb does. Carrying the ball it runs to its shooting spot (level 1 shoots
 * at once, level 2 inside 40 units, level 3 stops dead at 24 and then lifts).
 */
export const createHoopsBot = (): Bot<HoopsView, HoopsAction | null> => {
  let queue: HoopsView[] = [];
  let sent: Heading | null = null;
  let target: Vec = { x: 50, y: 140 };
  let speed = PLAYER_SPEED;
  let stillFor = 0;
  let lastTick = 0;
  const scorer = createHeuristicBot<HoopsView, Heading>(
    {
      candidates: headings,
      score: (view, heading) =>
        0 -
        distance(
          { x: view.me.x + heading.x * speed * LOOK, y: view.me.y + heading.y * speed * LOOK },
          target,
        ),
    },
    NOISE,
  );
  const reset = (): void => {
    queue = [];
    sent = null;
    stillFor = 0;
    lastTick = 0;
  };
  const move = (
    view: HoopsView,
    rng: Rng,
    level: BotLevel,
    at: Vec,
    pace: number,
  ): HoopsAction | null => {
    target = at;
    speed = pace;
    const heading = scorer.pick(view, rng, level);
    if (sent !== null && Math.hypot(heading.x - sent.x, heading.y - sent.y) < SAME) return null;
    sent = heading;
    return steerFor(heading);
  };
  return {
    reset,
    pick(view, rng, level) {
      // time ran backwards: a new round began without a reset
      if (view.tick < lastTick) reset();
      lastTick = view.tick;
      const settings = HOOPS_BOT_LEVELS[level];
      queue.push(view);
      if (queue.length > settings.delay + 1) queue = queue.slice(queue.length - settings.delay - 1);
      const seen = queue[0] as HoopsView;
      if (view.over || view.phase !== "play" || queue.length <= settings.delay) return null;
      if (!seen.me.carrying) {
        stillFor = 0;
        if (view.tick % THINK_EVERY !== 0) return null;
        return move(seen, rng, level, targetOf(seen, settings), PLAYER_SPEED);
      }
      const gap = distance(seen.me, FAR_HOOP);
      if (gap <= settings.shootRange + 1.5) {
        if (!settings.stops) return { type: "release" };
        stillFor += 1;
        if (stillFor > STOP_TICKS && speedOfPlayer(seen) < 2) return { type: "release" };
        sent = { x: 0, y: 0 };
        return stillFor === 1 ? steerFor({ x: 0, y: 0 }) : null;
      }
      stillFor = 0;
      if (view.tick % THINK_EVERY !== 0) return null;
      return move(seen, rng, level, spotOf(seen, settings), CARRY_SPEED);
    },
  };
};
