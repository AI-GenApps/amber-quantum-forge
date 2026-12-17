import type { Rng } from "@web-games/kit";
import { createHeuristicBot, type ScoringModel } from "../../bot/heuristic";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { clamp, degToRad } from "../../kits/aim/aim";
import { BAMBOO_ERROR, BAMBOO_THINK_TICKS, CANE_W, HEADING_MAX_DEG } from "./constants";
import { caneSpan, swipeFor, throwAgainst } from "./flight";
import type { BambooAction, BambooView } from "./types";

/** A (heading, spin) pair the bot may throw. */
export interface Candidate {
  readonly heading: number;
  readonly spin: number;
}

const HEADING_STEP_DEG = 2.5;
const SPIN_STEP = 0.25;
/** Level 1 picks a random one of this many best candidates, this often. */
const EASY_TOP = 10;
const EASY_RANDOM_CHANCE = 0.25;
/** Level 3 drops candidates that cross within this many units of its last miss. */
const MISS_RADIUS = 2;

/** Every throw on a regular grid of headings and spins. */
export const allCandidates = (): readonly Candidate[] => {
  const out: Candidate[] = [];
  for (let h = -HEADING_MAX_DEG; h <= HEADING_MAX_DEG + 1e-9; h += HEADING_STEP_DEG) {
    for (let s = -1; s <= 1 + 1e-9; s += SPIN_STEP) out.push({ heading: degToRad(h), spin: s });
  }
  return out;
};
const GRID = allCandidates();

/** How well a throw does: canes cut first, a neighbouring pair a little more, a safe margin a little more. */
export const scoreThrow = (
  targets: BambooView["targets"],
  c: Candidate,
  level: BotLevel,
): number => {
  const thrown = throwAgainst(targets, c.heading, c.spin);
  const [a, b] = thrown.cut;
  let value = thrown.cut.length * 10;
  if (a !== undefined && b !== undefined && b - a === 1) value += level === 3 ? 4 : 2;
  const margin = thrown.cut.map((i) => {
    const { left, right } = caneSpan(i);
    return Math.min(thrown.crossX - left, right - thrown.crossX) + CANE_W / 2;
  });
  if (margin.length > 0) value += 0.01 * Math.min(...margin);
  return value;
};

const crossOf = (c: Candidate, targets: BambooView["targets"]): number =>
  throwAgainst(targets, c.heading, c.spin).crossX;

/** Candidates for one level; level 1 sometimes offers only one of its ten best. */
const candidatesFor =
  (level: BotLevel, missX: () => number | null) =>
  (view: BambooView, rng: Rng): readonly Candidate[] => {
    const miss = missX();
    let pool = GRID;
    if (level === 3 && miss !== null) {
      pool = GRID.filter((c) => Math.abs(crossOf(c, view.targets) - miss) > MISS_RADIUS);
      if (pool.length === 0) pool = GRID;
    }
    if (level !== 1 || !rng.chance(EASY_RANDOM_CHANCE)) return pool;
    const ranked = [...pool].sort(
      (x, y) => scoreThrow(view.targets, y, level) - scoreThrow(view.targets, x, level),
    );
    return [rng.pick(ranked.slice(0, EASY_TOP))];
  };

/** A bell-shaped number in -1..1, from three uniform draws. */
const bell = (rng: Rng): number => (rng.next() + rng.next() + rng.next()) / 1.5 - 1;

export const blurThrow = (c: Candidate, level: BotLevel, rng: Rng): Candidate => {
  const error = BAMBOO_ERROR[level];
  return {
    heading: clamp(
      c.heading + bell(rng) * degToRad(error.headingDeg),
      -degToRad(HEADING_MAX_DEG),
      degToRad(HEADING_MAX_DEG),
    ),
    spin: clamp(c.spin + bell(rng) * error.spin, -1, 1),
  };
};

/**
 * Heuristic bot (class M): scores every (heading, spin) on the core's own flight function, keeps the
 * best, blurs it by its error and sends the matching swipe. Level 3 remembers where its last miss
 * crossed and avoids it. Make one per seat: it remembers its plan.
 */
export const createBambooBot = (
  thinkTicks: LevelTable<number> = BAMBOO_THINK_TICKS,
): Bot<BambooView, BambooAction | null> => {
  let planned: { readonly throwNo: number; readonly action: BambooAction } | null = null;
  let missX: number | null = null;
  const none = { noise: 0, random: 0 };
  const pickers = ([1, 2, 3] as const).map((level) => {
    const model: ScoringModel<BambooView, Candidate> = {
      candidates: candidatesFor(level, () => missX),
      score: (view, c) => scoreThrow(view.targets, c, level),
    };
    return createHeuristicBot(model, { 1: none, 2: none, 3: none });
  });

  const plan = (view: BambooView, rng: Rng, level: BotLevel): BambooAction => {
    const own = view.lastOwn;
    missX = own !== null && !own.lost && !own.out && own.cut.length === 0 ? own.crossX : null;
    const best = (pickers[level - 1] as (typeof pickers)[number]).pick(view, rng, level);
    const blurred = blurThrow(best, level, rng);
    return swipeFor(blurred.heading, blurred.spin);
  };

  return {
    pick(view, rng, level) {
      if (!view.yourTurn || view.stage !== "aim") return null;
      if (view.stageAge < thinkTicks[level]) return null;
      if (planned === null || planned.throwNo !== view.throwNo) {
        planned = { throwNo: view.throwNo, action: plan(view, rng, level) };
      }
      return planned.action;
    },
    reset() {
      planned = null;
      missX = null;
    },
  };
};

export const bambooBot = createBambooBot();
