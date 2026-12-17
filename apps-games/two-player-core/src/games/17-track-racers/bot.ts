import type { Rng } from "@web-games/kit";
import { createReactorBot, type ReactionLevel } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { ACCELERATION, BRAKING, SAFE_SPEED, STEPS_PER_SECOND } from "./constants";
import type { TrackAction, TrackView } from "./types";

/** How one level drives. Distances are track units, times are fixed steps. */
export interface Driving {
  readonly reaction: ReactionLevel;
  /** The lift point before a bend is off by up to this many units either way. */
  readonly liftError: number;
  /** Chance per bend of lifting too little and entering about 20 units/s too fast. */
  readonly tooFast: number;
  /** Steps the bot waits after a spin-out ends before it presses again. */
  readonly spinDelay: number;
  /** Extra caution: units of lift distance and units/s of speed kept in hand inside a bend. */
  readonly caution: number;
}

/** Never faster than the 8-step floor of the reactor adapter, so the hard bot stays beatable. */
export const DRIVING: LevelTable<Driving> = {
  1: {
    reaction: { meanTicks: 15, spreadTicks: 5, lapse: 0.05 },
    liftError: 50,
    tooFast: 0.15,
    spinDelay: 18,
    caution: 14,
  },
  2: {
    reaction: { meanTicks: 9, spreadTicks: 2, lapse: 0.02 },
    liftError: 25,
    tooFast: 0.05,
    spinDelay: 0,
    caution: 8,
  },
  3: {
    reaction: { meanTicks: 8, spreadTicks: 0, lapse: 0 },
    liftError: 10,
    tooFast: 0.01,
    spinDelay: 0,
    caution: 2,
  },
};

const REACTION_LEVELS: LevelTable<ReactionLevel> = {
  1: DRIVING[1].reaction,
  2: DRIVING[2].reaction,
  3: DRIVING[3].reaction,
};

/** Extra speed the bot accepts at a bend entry when it "lifts too little". */
export const TOO_FAST_EXTRA = 20;
/** The bot lifts for good once its heat meter passes this. */
const HEAT_LIMIT = 0.6;

interface BendPlan {
  readonly error: number;
  readonly extra: number;
  /** Set once the bot has lifted for this bend, so it does not flicker back on the approach. */
  lifted: boolean;
}

/**
 * Bot class E: a scripted driver behind the reactor adapter. The cue is "my finger should be in
 * the other state" (lift before a bend, press again after it); the adapter adds the reaction
 * time. It reads only its own view and sends the same `throttle` action a finger does.
 */
export const createTrackBot = (): Bot<TrackView, TrackAction | null> => {
  let level: BotLevel = 2;
  let rng: Rng | null = null;
  let plans = new Map<number, BendPlan>();
  let spinning = false;
  let spinEnded = Number.NEGATIVE_INFINITY;

  const planFor = (view: TrackView): BendPlan => {
    const known = plans.get(view.ahead.bendId);
    if (known) return known;
    const setting = DRIVING[level];
    const source = rng as Rng;
    const plan: BendPlan = {
      error: source.float(-setting.liftError, setting.liftError),
      extra: source.chance(setting.tooFast) ? TOO_FAST_EXTRA : 0,
      lifted: false,
    };
    plans.set(view.ahead.bendId, plan);
    return plan;
  };

  /** Whether the finger should be down now. */
  const want = (view: TrackView): boolean => {
    const setting = DRIVING[level];
    const lag = setting.reaction.meanTicks;
    if (view.spin > 0) {
      spinning = true;
      return false;
    }
    if (spinning) {
      spinning = false;
      spinEnded = view.tick;
    }
    if (view.tick - spinEnded < setting.spinDelay) return false;
    const plan = planFor(view);
    const speed = view.cars[view.you].speed;
    if (view.heat > HEAT_LIMIT) return false;
    if (view.ahead.inside) {
      // Hold the car near the safe speed; allow for the speed gained while the finger is slow.
      return speed < SAFE_SPEED - setting.caution - (ACCELERATION * lag) / STEPS_PER_SECOND;
    }
    if (plan.lifted) return false;
    const target = SAFE_SPEED + plan.extra;
    const braking = Math.max(0, (speed * speed - target * target) / (2 * BRAKING));
    const travelled = (speed * lag) / STEPS_PER_SECOND;
    if (view.ahead.distance > braking + travelled + plan.error + setting.caution * 2) return true;
    plan.lifted = true;
    return false;
  };

  const reactor = createReactorBot<TrackView, TrackAction>({
    levels: REACTION_LEVELS,
    tick: (view) => view.tick,
    cue: (view) => {
      if (view.winner !== null) return null;
      const down = want(view);
      return down === view.throttle ? null : down ? "press" : "lift";
    },
    respond: (view) => ({ type: "throttle", on: want(view) }),
  });

  return {
    reset() {
      plans = new Map();
      spinning = false;
      spinEnded = Number.NEGATIVE_INFINITY;
      reactor.reset?.();
    },
    pick(view, source, botLevel) {
      level = botLevel;
      rng = source;
      return reactor.pick(view, source, botLevel);
    },
  };
};
