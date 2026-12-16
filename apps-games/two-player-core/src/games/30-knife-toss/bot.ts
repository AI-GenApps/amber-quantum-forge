import type { Rng } from "@web-games/kit";
import { createReactorBot, type ReactionLevel } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { SEPARATION, STEPS_PER_SECOND } from "./constants";
import { angularDistance, normalise } from "./plan";
import { landingAngle } from "./rules";
import type { KnifeAction, KnifeView } from "./types";

/** How one level plays. Angles are degrees, times are fixed steps. */
export interface Throwing {
  readonly reaction: ReactionLevel;
  /** The predicted landing angle is off by up to this much either way. */
  readonly error: number;
  /** Chance a throw judges the gap the wrong way round (throws into a blocked spot, or waits). */
  readonly wrong: number;
  /** Steps the bot stops throwing after one of its blades clashed. */
  readonly clashPause: number;
}

/** Never faster than the 8-step floor of the reactor adapter. */
export const THROWING: LevelTable<Throwing> = {
  1: {
    reaction: { meanTicks: 26, spreadTicks: 8, lapse: 0.1 },
    error: 10,
    wrong: 0.2,
    clashPause: 30,
  },
  2: {
    reaction: { meanTicks: 9, spreadTicks: 2, lapse: 0.02 },
    error: 6,
    wrong: 0.08,
    clashPause: 0,
  },
  3: { reaction: { meanTicks: 8, spreadTicks: 0, lapse: 0 }, error: 3, wrong: 0.02, clashPause: 0 },
};

const REACTION_LEVELS: LevelTable<ReactionLevel> = {
  1: THROWING[1].reaction,
  2: THROWING[2].reaction,
  3: THROWING[3].reaction,
};

const THROW: KnifeAction = { type: "throw" };

/** Where the log will be `steps` from now, if it keeps turning at its present speed. */
export const predictedLog = (view: KnifeView, steps: number): number =>
  normalise(view.angle + (view.omega * steps) / STEPS_PER_SECOND);

/**
 * Whether a blade thrown now looks free to stick: its predicted landing spot is at least the
 * separation from every stuck blade and, for the sharper levels, from the blades in the air.
 */
export const gapLooksClear = (view: KnifeView, error: number, careful: boolean): boolean => {
  const flight = 7;
  const spot = landingAngle(view.you, predictedLog(view, flight) + error);
  const inTheWay = (angle: number): boolean => angularDistance(angle, spot) < SEPARATION;
  if (view.blades.some((blade) => inTheWay(blade.angle))) return false;
  if (!careful) return true;
  return !view.flying.some((blade) =>
    inTheWay(landingAngle(blade.seat, predictedLog(view, blade.lands - view.tick))),
  );
};

/**
 * Bot class E: a scripted thrower behind the reactor adapter. The cue is "I may throw"; after the
 * reaction time it predicts where the log will be when the blade lands and throws if that spot is
 * free (or looks free: a level-dependent share of judgements is wrong). A declined cue is
 * renewed, so it looks again after another reaction time.
 */
export const createKnifeBot = (): Bot<KnifeView, KnifeAction | null> => {
  let level: BotLevel = 2;
  let rng: Rng | null = null;
  let declined = 0;
  let thrown = 0;
  let pausedUntil = Number.NEGATIVE_INFINITY;
  let lastLost = 0;

  const watchClashes = (view: KnifeView): void => {
    const lost = view.lost[view.you];
    if (lost > lastLost) pausedUntil = view.tick + THROWING[level].clashPause;
    lastLost = lost;
  };

  const reactor = createReactorBot<KnifeView, KnifeAction | null>({
    levels: REACTION_LEVELS,
    tick: (view) => view.tick,
    cue: (view) => {
      watchClashes(view);
      if (view.winner !== null || view.hand[view.you] === 0 || view.cooldown > 0) return null;
      if (view.tick < pausedUntil) return null;
      return `${view.stage}:${thrown}:${declined}`;
    },
    respond: (view) => {
      const setting = THROWING[level];
      const source = rng as Rng;
      if (view.hand[view.you] === 0 || view.cooldown > 0) return null;
      const clear = gapLooksClear(view, source.float(-setting.error, setting.error), level > 1);
      const throws = source.chance(setting.wrong) ? !clear : clear;
      if (!throws) {
        declined += 1;
        return null;
      }
      thrown += 1;
      return THROW;
    },
  });

  return {
    reset() {
      declined = 0;
      thrown = 0;
      pausedUntil = Number.NEGATIVE_INFINITY;
      lastLost = 0;
      reactor.reset?.();
    },
    pick(view, source, botLevel) {
      level = botLevel;
      rng = source;
      return reactor.pick(view, source, botLevel);
    },
  };
};
