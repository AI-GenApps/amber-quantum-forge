import type { Rng } from "@web-games/kit";
import { createHeuristicBot, type HeuristicLevel } from "../../bot/heuristic";
import { createReactorBot, type ReactionLevel } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import type { Point } from "../../input/geometry";
import { segmentAt, sightBase } from "./board";
import { MIN_DRAG, SWAY_FRESH } from "./constants";
import { AIM_SPOTS, expectedUtility, fingerFor, TREBLE_TWENTY } from "./plan";
import type { DartAction, DartView } from "./types";

/** How one level throws. Times are steps (60 a second) counted from the start of the dart. */
export interface DartLevel {
  /** The bot does not release before this many steps into the dart. */
  readonly releaseAt: number;
  /** After `releaseAt` it waits this long for the sway to be small, then releases anyway. */
  readonly waitMax: number;
  /** It releases once the hand sway is this small (board units). */
  readonly swayLimit: number;
  /** Aim noise: how far its finger lands from the spot it chose (board units). */
  readonly noise: number;
  /** Chance of ignoring the finish and aiming at treble 20 anyway. */
  readonly stubborn: number;
  /** Extra steps it keeps waiting when letting go now would bust (0 = it does not look). */
  readonly bustWait: number;
}

export const DART_LEVELS: LevelTable<DartLevel> = {
  // easy: thinks 1.5 s, lets go at once, often aims at the 20 area even when it could finish
  1: { releaseAt: 90, waitMax: 0, swayLimit: 99, noise: 5, stubborn: 0.5, bustWait: 0 },
  // medium: waits up to 0.6 s for the sway to be small
  2: { releaseAt: 40, waitMax: 36, swayLimit: 1.5, noise: 2.6, stubborn: 0, bustWait: 0 },
  // hard: waits up to 1.2 s for the sway to cross zero
  3: { releaseAt: 36, waitMax: 72, swayLimit: 1, noise: 1.3, stubborn: 0, bustWait: 36 },
};

/** The scorer's own blur is small; the level lives in the aim noise and the release timing. */
export const DART_BLUR: LevelTable<HeuristicLevel> = {
  1: { noise: 0.02, random: 0 },
  2: { noise: 0.02, random: 0 },
  3: { noise: 0.02, random: 0 },
};

/** Steps before the bot puts its finger down. */
export const DART_REACTION: LevelTable<ReactionLevel> = {
  1: { meanTicks: 24, spreadTicks: 8, lapse: 0.1 },
  2: { meanTicks: 18, spreadTicks: 6, lapse: 0.05 },
  3: { meanTicks: 12, spreadTicks: 3, lapse: 0 },
};

/** More than this left and the bot simply throws at treble 20. */
export const FAR_FROM_FINISH = 100;

/**
 * A bell-shaped number from three uniform draws, scaled so that two of them (one per axis) land on
 * average one `noise` away from the aim: per axis it spreads 0.8 noise, never more than 2.4.
 */
const offsetOf = (rng: Rng, noise: number): number =>
  ((rng.next() + rng.next() + rng.next()) / 1.5 - 1) * 2.4 * noise;

/** How far darts scatter from an aim for planning: the aim noise plus the hand sway, in quadrature. */
export const planSpread = (level: BotLevel): number =>
  Math.hypot(DART_LEVELS[level].noise * 0.8, SWAY_FRESH * 0.5);

/**
 * The spot a level aims at for this view. Far from the finish it throws at treble 20; near it, the
 * spot with the best expected result given how widely its darts scatter (so a bot that scatters
 * widely keeps off the narrow finishing segments and away from the bust).
 */
export const chooseSpot = (view: DartView, level: BotLevel, rng: Rng): Point => {
  const own = view.remaining[view.you];
  if (rng.chance(DART_LEVELS[level].stubborn)) return TREBLE_TWENTY;
  if (view.sudden) return { x: 0, y: 0 };
  if (own > FAR_FROM_FINISH) return TREBLE_TWENTY;
  const context = { remaining: own, turnScore: view.turnScore };
  const spread = planSpread(level);
  const aimer = createHeuristicBot<DartView, Point>(
    {
      candidates: () => AIM_SPOTS,
      score: (_view, spot) => expectedUtility(spot, spread, context),
    },
    DART_BLUR,
  );
  return aimer.pick(view, rng, level);
};

/** The aim action for a spot, with the level's finger noise. */
export const aimFor = (spot: Point, level: BotLevel, rng: Rng): DartAction => {
  const noise = DART_LEVELS[level].noise;
  return {
    type: "aim",
    ...fingerFor({ x: spot.x + offsetOf(rng, noise), y: spot.y + offsetOf(rng, noise) }),
  };
};

/**
 * Bot class M. When its dart starts it waits a reaction time, chooses a spot from its remaining
 * score, drags there (with the level's noise) and releases when its hand sway is small, or when it
 * has waited long enough. It reads only the view: the scores, its turn's darts and its own sight.
 * Make one per seat.
 */
export const createDartBot = (): Bot<DartView, DartAction | null> => {
  let queue: DartAction[] = [];
  let aimed: Point = { x: 0, y: 0 };
  const starters = ([1, 2, 3] as const).map((lv) =>
    createReactorBot<DartView, true>({
      cue: (view) =>
        view.yourTurn && view.press === null
          ? `dart:${view.turnDarts.length}:${view.round}:${view.sudden}`
          : null,
      tick: (view) => view.tick,
      respond: () => true,
      levels: { 1: DART_REACTION[lv], 2: DART_REACTION[lv], 3: DART_REACTION[lv] },
    }),
  );

  const plan = (view: DartView, rng: Rng, level: BotLevel): DartAction => {
    const spot = chooseSpot(view, level, rng);
    const chosen = aimFor(spot, level, rng);
    const length = chosen.type === "aim" ? Math.hypot(chosen.dx, chosen.dy) : 0;
    aimed = chosen.type === "aim" ? sightBase(chosen.dx, chosen.dy) : { x: 0, y: 0 };
    // a drag under the minimum would be cancelled: touch down with a longer drag first
    queue = length < MIN_DRAG ? [{ type: "aim", dx: MIN_DRAG + 2, dy: 0 }, chosen] : [chosen];
    return queue.shift() as DartAction;
  };

  return {
    reset() {
      queue = [];
      for (const starter of starters) starter.reset?.();
    },
    pick(view, rng, level) {
      if (view.winner !== null || !view.yourTurn) {
        queue = [];
        return null;
      }
      if (view.press === null) {
        const start = starters[level - 1]?.pick(view, rng, level);
        return start ? plan(view, rng, level) : null;
      }
      const next = queue.shift();
      if (next) return next;
      const setting = DART_LEVELS[level];
      if (view.turnAge < setting.releaseAt || view.sight === null) return null;
      const sway = Math.hypot(view.sight.x - aimed.x, view.sight.y - aimed.y);
      const waited = view.turnAge - setting.releaseAt;
      if (sway <= setting.swayLimit) return { type: "release" };
      if (waited < setting.waitMax) return null;
      // hard bot: out of patience, but it still will not let go into a bust if it can wait a bit more
      const busts = !view.sudden && segmentAt(view.sight).value > view.remaining[view.you];
      return busts && waited < setting.waitMax + setting.bustWait ? null : { type: "release" };
    },
  };
};

export const dartBot = createDartBot();
