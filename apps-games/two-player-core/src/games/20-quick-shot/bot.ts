import type { Rng } from "@web-games/kit";
import { createReactorBot, type ReactionLevel } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { boardAfter, heightOf } from "./boards";
import { HEIGHT, HEIGHT_PERIOD, SIDE_PERIOD, WIDTH } from "./constants";
import { sweepX, sweepY } from "./rules";
import type { Board, QuickAction, QuickView } from "./types";

/** How one level shoots. Errors are range points; times are fixed steps. */
export interface Aiming {
  readonly reaction: ReactionLevel;
  /** The sideways lock is off by up to this much either way. */
  readonly errorX: number;
  /** The height lock is off by up to this much either way. */
  readonly errorY: number;
  /** Chance of choosing a small board when one is up (the rest of the time a big one). */
  readonly smallChance: number;
}

/** Never faster than the 8-step floor of the reactor adapter between its two taps. */
export const AIMING: LevelTable<Aiming> = {
  1: {
    reaction: { meanTicks: 21, spreadTicks: 6, lapse: 0.05 },
    errorX: 55,
    errorY: 60,
    smallChance: 0,
  },
  2: {
    reaction: { meanTicks: 9, spreadTicks: 2, lapse: 0.02 },
    errorX: 28,
    errorY: 30,
    smallChance: 0.6,
  },
  3: {
    reaction: { meanTicks: 10, spreadTicks: 3, lapse: 0 },
    errorX: 12,
    errorY: 14,
    smallChance: 1,
  },
};

const REACTION_LEVELS: LevelTable<ReactionLevel> = {
  1: AIMING[1].reaction,
  2: AIMING[2].reaction,
  3: AIMING[3].reaction,
};

const LOCK: QuickAction = { type: "lock" };
const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

/** The first step at or after `from` at which a sweep reads closest to `wanted`. */
export const crossing = (
  read: (tick: number) => number,
  from: number,
  span: number,
  wanted: number,
) => {
  let best = from;
  let bestGap = Number.POSITIVE_INFINITY;
  for (let tick = from; tick < from + span; tick += 1) {
    const gap = Math.abs(read(tick) - wanted);
    if (gap < bestGap) {
      best = tick;
      bestGap = gap;
    }
  }
  return best;
};

interface Plan {
  /** Step of the sideways lock. */
  readonly firstLock: number;
  /** Height the second lock should read. */
  readonly wantedY: number;
}

/**
 * Bot class E: a scripted shooter behind the reactor adapter. For each shot it picks a board,
 * works out the steps at which each sweeping line reads where it should (leading the board's
 * drift), and raises a cue a reaction time before each of those steps. The adapter adds the
 * reaction time, so the lock lands on the planned step give or take the level's spread.
 */
export const createQuickBot = (): Bot<QuickView, QuickAction | null> => {
  let level: BotLevel = 2;
  let rng: Rng | null = null;
  let current: { readonly start: number; readonly plan: Plan } | null = null;

  const choose = (view: QuickView, setting: Aiming, source: Rng): Board => {
    const boards = view.range.boards;
    const small = boards.filter((board) => board.small);
    const big = boards.filter((board) => !board.small);
    const wantSmall = small.length > 0 && source.chance(setting.smallChance);
    return source.pick(wantSmall ? small : big.length > 0 ? big : small);
  };

  /** Works the two lock steps out together, since the sideways aim leads the board to the shot. */
  const planFor = (view: QuickView): Plan => {
    const start = view.range.stageStart;
    if (current?.start === start) return current.plan;
    const setting = AIMING[level];
    const source = rng as Rng;
    const lag = setting.reaction.meanTicks;
    const board = choose(view, setting, source);
    const errorX = source.float(-setting.errorX, setting.errorX);
    const errorY = source.float(-setting.errorY, setting.errorY);
    const wantedY = clamp(heightOf(board) + errorY, 0, HEIGHT);
    let shot = start + 2 * lag + HEIGHT_PERIOD / 2;
    let firstLock = start + lag;
    for (let round = 0; round < 3; round += 1) {
      const wantedX = clamp(boardAfter(board, Math.max(0, shot - view.tick)).x + errorX, 0, WIDTH);
      firstLock = crossing((t) => sweepX(start, t), start + lag, SIDE_PERIOD, wantedX);
      shot = crossing((t) => sweepY(firstLock, t), firstLock + lag, HEIGHT_PERIOD, wantedY);
    }
    const plan = { firstLock, wantedY };
    current = { start, plan };
    return plan;
  };

  const reactor = createReactorBot<QuickView, QuickAction>({
    levels: REACTION_LEVELS,
    tick: (view) => view.tick,
    cue: (view) => {
      const { range } = view;
      if (view.winner !== null || view.tick < range.recoveryUntil) return null;
      const lag = AIMING[level].reaction.meanTicks;
      if (range.stage === 1) {
        return view.tick >= planFor(view).firstLock - lag ? `a:${range.stageStart}` : null;
      }
      const wanted = current?.plan.wantedY ?? sweepY(range.stageStart, view.tick);
      const at = crossing(
        (t) => sweepY(range.stageStart, t),
        range.stageStart + lag,
        HEIGHT_PERIOD,
        wanted,
      );
      return view.tick >= at - lag ? `b:${range.stageStart}` : null;
    },
    respond: () => LOCK,
  });

  return {
    reset() {
      current = null;
      reactor.reset?.();
    },
    pick(view, source, botLevel) {
      level = botLevel;
      rng = source;
      return reactor.pick(view, source, botLevel);
    },
  };
};
