import type { Rng } from "@web-games/kit";
import { createHeuristicBot, type HeuristicLevel } from "../../bot/heuristic";
import { createReactorBot, type ReactionLevel } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { MIN_DRAG, SIGHT_GAIN, WIND_PUSH } from "./constants";
import { distanceOf, landingOf, sightBase } from "./scoring";
import type { BullseyeAction, BullseyeView } from "./types";

/** How one level shoots. Times are steps (60 a second) counted from the start of the turn. */
export interface BullseyeLevel {
  /** The bot does not release before this many steps into the turn. */
  readonly releaseAt: number;
  /** After `releaseAt` it waits this long for the sway to be small, then releases anyway. */
  readonly waitMax: number;
  /** It releases once the arrow would land this close to the centre (board units). */
  readonly landingLimit: number;
}

export const BULLSEYE_LEVELS: LevelTable<BullseyeLevel> = {
  // easy: lets go at once after 1.5 s of thinking
  1: { releaseAt: 90, waitMax: 0, landingLimit: 0 },
  // medium: waits up to 0.6 s for a good moment in the sway
  2: { releaseAt: 50, waitMax: 36, landingLimit: 4 },
  // hard: waits up to 1.2 s for the sway to bring the arrow close to the centre
  3: { releaseAt: 40, waitMax: 72, landingLimit: 4.8 },
};

/**
 * The scorer's own blur is small; the level lives in how many sight points the bot tries and how
 * far from its intended aim they may be (about 4, 2 and 0.8 units of landing error on average).
 */
export const AIM_BLUR: LevelTable<HeuristicLevel> = {
  1: { noise: 0.02, random: 0 },
  2: { noise: 0.02, random: 0 },
  3: { noise: 0.02, random: 0 },
};

export interface AimTrials {
  /** Sight points tried per arrow. */
  readonly count: number;
  /** They are spread over a disc of this radius (board units) around the intended aim. */
  readonly radius: number;
}

export const AIM_TRIALS: LevelTable<AimTrials> = {
  1: { count: 2, radius: 7.5 },
  2: { count: 8, radius: 6 },
  3: { count: 40, radius: 5 },
};

/** Steps before the bot puts its finger down. */
export const BULLSEYE_REACTION: LevelTable<ReactionLevel> = {
  1: { meanTicks: 24, spreadTicks: 8, lapse: 0.1 },
  2: { meanTicks: 18, spreadTicks: 6, lapse: 0.05 },
  3: { meanTicks: 12, spreadTicks: 3, lapse: 0 },
};

/** The wind the bot believes in: easy often reads half of it, medium is within 10%, hard is exact. */
export const readWind = (wind: number, level: BotLevel, rng: Rng): number => {
  if (level === 1) return rng.chance(0.3) ? wind * 0.5 : wind;
  if (level === 2) return wind * (1 + rng.float(-0.1, 0.1));
  return wind;
};

/** An aim action that puts the sight (before sway) at `point`. */
const aimAt = (point: { x: number; y: number }): BullseyeAction => ({
  type: "aim",
  dx: point.x / SIGHT_GAIN,
  dy: point.y / SIGHT_GAIN,
});

/** The sight points a level tries: spread over a disc around the aim that cancels the wind. */
export const sightTrials = (believedWind: number, level: BotLevel, rng: Rng): BullseyeAction[] => {
  const { count, radius } = AIM_TRIALS[level];
  const centre = { x: -believedWind * WIND_PUSH, y: 0 };
  return Array.from({ length: count }, () => {
    const turn = rng.float(0, 2 * Math.PI);
    const reach = radius * Math.sqrt(rng.next());
    return aimAt({ x: centre.x + reach * Math.cos(turn), y: centre.y + reach * Math.sin(turn) });
  });
};

/** Where an aim action puts the sight before sway, and so where the arrow lands in this wind. */
export const plannedLanding = (action: BullseyeAction, wind: number): number => {
  if (action.type !== "aim") return Number.POSITIVE_INFINITY;
  const base = sightBase(action.dx, action.dy);
  return distanceOf({ x: base.x + wind * WIND_PUSH, y: base.y });
};

/**
 * Bot class M. When its turn starts it waits a reaction time, reads the wind (as well as its
 * level can), and the heuristic scorer picks the finger offset whose landing, without sway, is
 * nearest the centre, blurred by its level. It then waits for a good moment in the sway and
 * releases. It reads only the view: the wind, its own finger and its own sight. Make one per seat.
 */
export const createBullseyeBot = (): Bot<BullseyeView, BullseyeAction | null> => {
  let believed = 0;
  let level: BotLevel = 2;
  let queue: BullseyeAction[] = [];
  const aimer = createHeuristicBot<BullseyeView, BullseyeAction>(
    {
      candidates: (view, rng) => {
        believed = readWind(view.wind, level, rng);
        return sightTrials(believed, level, rng);
      },
      score: (_view, action) => -plannedLanding(action, believed),
    },
    AIM_BLUR,
  );
  const starters = ([1, 2, 3] as const).map((lv) =>
    createReactorBot<BullseyeView, true>({
      cue: (view) => (view.yourTurn && view.press === null ? `shot:${view.shot}` : null),
      tick: (view) => view.tick,
      respond: () => true,
      levels: { 1: BULLSEYE_REACTION[lv], 2: BULLSEYE_REACTION[lv], 3: BULLSEYE_REACTION[lv] },
    }),
  );

  const plan = (view: BullseyeView, rng: Rng): BullseyeAction => {
    const chosen = aimer.pick(view, rng, level);
    const length = chosen.type === "aim" ? Math.hypot(chosen.dx, chosen.dy) : 0;
    // a drag under the minimum would be cancelled: touch down with a longer drag first
    queue = length < MIN_DRAG ? [{ type: "aim", dx: MIN_DRAG + 2, dy: 0 }, chosen] : [chosen];
    return queue.shift() as BullseyeAction;
  };

  return {
    reset() {
      queue = [];
      for (const starter of starters) starter.reset?.();
    },
    pick(view, rng, botLevel) {
      level = botLevel;
      if (view.winner !== null || !view.yourTurn) {
        queue = [];
        return null;
      }
      if (view.press === null) {
        const start = starters[botLevel - 1]?.pick(view, rng, botLevel);
        return start ? plan(view, rng) : null;
      }
      const next = queue.shift();
      if (next) return next;
      const setting = BULLSEYE_LEVELS[botLevel];
      if (view.turnAge < setting.releaseAt || view.sight === null) return null;
      const spot = landingOf(view.sight, view.wind);
      const waited = view.turnAge - setting.releaseAt;
      return waited >= setting.waitMax || distanceOf(spot) <= setting.landingLimit
        ? { type: "release" }
        : null;
    },
  };
};

export const bullseyeBot = createBullseyeBot();
