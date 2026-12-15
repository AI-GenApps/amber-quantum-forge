import type { Rng } from "@web-games/kit";
import { createHeuristicBot, type HeuristicLevel } from "../../bot/heuristic";
import type { Bot, LevelTable } from "../../bot/types";
import {
  BACK_PER_TICK,
  EDGE_Y,
  HOLD_TICKS,
  OUT_PER_TICK,
  TONGUE_REACH,
  TURN_MIN,
} from "./constants";
import type { FrogAction, FrogFliesView, FrogView } from "./types";
import { aimAt, createFlyWatch, dodgeTarget } from "./watch";

export interface Tuning {
  /** Steps the bot reads the fly late (never under the 8-step floor). */
  readonly delay: number;
  /** It shoots when its frog is this close to the predicted x. */
  readonly tolerance: number;
  /** Fewest steps between two of its shots. */
  readonly gap: number;
  /** It sidesteps a tongue on course for it once the tip is this close to its edge. */
  readonly dodgeFrom: number;
  /** Waits for a moment the fly is unlikely to turn. */
  readonly turnAware: boolean;
  /** Shoots at a rival that is locked out by its own tongue or a stun. */
  readonly punish: boolean;
}

/** Easy reads 0.4 s late, medium 0.22 s, hard 0.13 s (the adapters' 8-step floor). */
export const TUNING: LevelTable<Tuning> = {
  1: { delay: 24, tolerance: 12, gap: 48, dodgeFrom: 12, turnAware: false, punish: false },
  2: { delay: 13, tolerance: 6, gap: 72, dodgeFrom: 50, turnAware: false, punish: false },
  3: { delay: 8, tolerance: 3, gap: 30, dodgeFrom: 70, turnAware: true, punish: true },
};

export const NOISE: LevelTable<HeuristicLevel> = {
  1: { noise: 0.25, random: 0.05 },
  2: { noise: 0.08, random: 0 },
  3: { noise: 0.02, random: 0 },
};

/** A rival tongue is a threat when its line is this close to the bot's frog. */
export const DODGE_BAND = 12;
/** Steps a shot needs to get a tip within reach of a frog on the far edge. */
export const BLOW_TICKS = Math.ceil(TONGUE_REACH / OUT_PER_TICK);
/** After this many steps without a shot a hard bot stops waiting for a calm moment. */
export const IMPATIENT_TICKS = 180;
/** Slides closer than this to the target already sent are not repeated. */
export const SLIDE_STEP = 1.5;

/** How long a frog stays locked out (tongue out, or stunned), in steps. */
export const lockLeft = (frog: FrogView): number => {
  const home = TONGUE_REACH / BACK_PER_TICK;
  let tongue = 0;
  if (frog.phase === "out") tongue = (TONGUE_REACH - frog.len) / OUT_PER_TICK + HOLD_TICKS + home;
  else if (frog.phase === "hold") tongue = frog.hold + home;
  else if (frog.phase === "back") tongue = frog.len / BACK_PER_TICK;
  return Math.max(tongue, frog.stun);
};

/** The rival's tongue is on a course that would hit the bot's frog if it stayed. */
export const threatened = (view: FrogFliesView, dodgeFrom: number): boolean => {
  const { rival, me } = view;
  if (rival.phase === "idle" || Math.abs(rival.x - me.x) > DODGE_BAND) return false;
  return EDGE_Y.p1 - rival.tip.y <= dodgeFrom;
};

interface Option {
  readonly action: FrogAction | null;
  readonly value: number;
}

const WAIT: Option = { action: null, value: 0 };

const slideTo = (x: number, value: number): Option => ({ action: { type: "slide", x }, value });
const SHOOT: FrogAction = { type: "shoot" };

/**
 * Bot class M: a heuristic scorer. Every step it lists what it could do (wait, slide to where the
 * fly will be, slide out of a tongue's way, shoot, and at hard level shoot a locked-out rival),
 * values each and lets the level's noise blur the choice. Every action is one a player can send.
 */
export const createFrogBot = (): Bot<FrogFliesView, FrogAction | null> => {
  const watch = createFlyWatch();
  let lastShot: number | null = null;
  let lastTick = 0;
  let values = new Map<FrogAction | null, number>();
  const scorer = createHeuristicBot<FrogFliesView, FrogAction | null>(
    {
      candidates: () => [...values.keys()],
      score: (_view, action) => values.get(action) ?? 0,
    },
    NOISE,
  );
  const reset = (): void => {
    watch.reset();
    lastShot = null;
    lastTick = 0;
  };

  const optionsFor = (view: FrogFliesView, t: Tuning): Option[] => {
    const { me, rival } = view;
    const options: Option[] = [WAIT];
    const mobile = me.phase === "idle" && me.stun === 0;
    if (threatened(view, t.dodgeFrom)) {
      const target = dodgeTarget(me.x, rival.x);
      if (mobile && Math.abs(target - me.targetX) > SLIDE_STEP) options.push(slideTo(target, 100));
      return options;
    }
    const lock = lockLeft(rival);
    const gapDone = lastShot === null || view.tick - lastShot >= t.gap;
    if (t.punish && gapDone && lock >= BLOW_TICKS + 2) {
      if (me.ready && Math.abs(me.x - rival.x) <= t.tolerance)
        options.push({ action: SHOOT, value: 90 });
      else if (mobile && lock >= BLOW_TICKS + 2 + Math.abs(rival.x - me.x)) {
        if (Math.abs(rival.x - me.targetX) > SLIDE_STEP) options.push(slideTo(rival.x, 70));
      }
    }
    const aim = aimAt(view, watch);
    if (aim === null) return options;
    if (mobile && Math.abs(aim.x - me.targetX) > SLIDE_STEP) options.push(slideTo(aim.x, 40));
    const calm =
      !t.turnAware ||
      aim.ticks + (view.tick - watch.turnedAt()) <= TURN_MIN ||
      view.tick - (lastShot ?? 0) > IMPATIENT_TICKS;
    if (me.ready && gapDone && calm && view.fly.present && Math.abs(me.x - aim.x) <= t.tolerance) {
      options.push({ action: SHOOT, value: 80 });
    }
    return options;
  };

  return {
    reset,
    pick(view, rng: Rng, level) {
      // time ran backwards: a new round began without a reset
      if (view.tick < lastTick) reset();
      lastTick = view.tick;
      if (view.result !== null) return null;
      const tuning = TUNING[level];
      watch.observe(view, tuning.delay);
      values = new Map(optionsFor(view, tuning).map((o) => [o.action, o.value]));
      const action = scorer.pick(view, rng, level);
      if (action?.type === "shoot") lastShot = view.tick;
      return action;
    },
  };
};
