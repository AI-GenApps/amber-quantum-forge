import type { Rng } from "@web-games/kit";
import { createHeuristicBot, type HeuristicLevel } from "../../bot/heuristic";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import {
  HOVER_MAX_X,
  HOVER_MIN_X,
  PLATFORM_LEFT,
  PLATFORM_RIGHT,
  TURN_ANGLE_STEPS,
} from "./constants";
import { HULLS } from "./hulls";
import { type Landing, landOn } from "./landing";
import type { HullId, StackAction, StackView } from "./types";

/** Where a bot wants the piece: a sideways spot and a number of 45 degree turns. */
export interface Placement {
  readonly x: number;
  readonly turns: number;
}

export interface StackLevel {
  /** Steps of thinking before the first move. */
  readonly thinkSteps: number;
  /** Spots tried per turn (the easy bot keeps its best five, the hard bot looks at more). */
  readonly spots: number;
  /** Chance of a careless drop away from the chosen spot, and how far. */
  readonly carelessChance: number;
  readonly carelessOffset: number;
}

export const STACK_LEVELS: LevelTable<StackLevel> = {
  1: { thinkSteps: 36, spots: 12, carelessChance: 0.12, carelessOffset: 6 },
  2: { thinkSteps: 18, spots: 12, carelessChance: 0, carelessOffset: 0 },
  3: { thinkSteps: 9, spots: 28, carelessChance: 0, carelessOffset: 0 },
};

/** The easy bot picks one of its best five; the others take their best (a little blur for medium). */
const PICKER_LEVELS: LevelTable<HeuristicLevel> = {
  1: { noise: 0, random: 1 },
  2: { noise: 0.2, random: 0 },
  3: { noise: 0, random: 0 },
};

/** How hard a hull is to set down on a bumpy top, 0 (easy) to 1 (awkward). */
export const AWKWARD: Readonly<Record<HullId, number>> = {
  puff: 0.6,
  bun: 0.1,
  snail: 0.2,
  cub: 0.1,
  wedge: 1,
  shell: 0.8,
};

const MISS = 1000;

/** Distinct turns for a hull: a circle has one, the rest have all eight. */
export const turnsFor = (hull: HullId): readonly number[] =>
  HULLS[hull].radius > 0 ? [0] : Array.from({ length: TURN_ANGLE_STEPS }, (_, i) => i);

const placementsFor = (view: StackView, spots: number, rng: Rng): Placement[] => {
  const hover = view.hover;
  if (hover === null) return [];
  const span = (PLATFORM_RIGHT - PLATFORM_LEFT) / spots;
  const out: Placement[] = [];
  for (let k = 0; k < spots; k += 1) {
    const x = Math.min(
      HOVER_MAX_X,
      Math.max(HOVER_MIN_X, PLATFORM_LEFT + (k + rng.float(0, 1)) * span),
    );
    for (const turns of turnsFor(hover.hull)) out.push({ x, turns });
  }
  return out;
};

const landing = (view: StackView, placement: Placement): Landing => {
  const hover = view.hover;
  if (hover === null) throw new Error("stack bot: no hovering piece to place");
  return landOn(view.pieces, hover.hull, placement.x, placement.turns, hover.y);
};

/** Support the piece would rest on, favouring a wide base with the centre well inside it. */
const stability = (spot: Landing): number =>
  spot.landed
    ? 3 * Math.min(spot.margin, 6) + Math.min(spot.width, 12) - 0.5 * spot.flatness
    : -MISS;

const scorerFor = (level: BotLevel): ((view: StackView, placement: Placement) => number) => {
  if (level === 1)
    return (view, p) => (landing(view, p).landed ? -landing(view, p).flatness : -MISS);
  if (level === 2) return (view, p) => stability(landing(view, p));
  return (view, p) => {
    const spot = landing(view, p);
    const base = stability(spot) - (spot.margin < 1.5 ? 12 : 0);
    // Leave a bumpy top when the rival's next piece is an awkward one, but only on solid ground.
    const trap = spot.margin >= 2.5 ? AWKWARD[view.next] * 0.8 * spot.topSpread : 0;
    return base + trap - 0.4 * spot.topSpread;
  };
};

const pickerFor = (level: BotLevel, spots: number) =>
  createHeuristicBot<StackView, Placement>(
    {
      candidates: (view, rng) => {
        const all = placementsFor(view, spots, rng);
        if (level !== 1) return all;
        const score = scorerFor(1);
        return all
          .map((p) => ({ p, s: score(view, p) }))
          .sort((a, b) => b.s - a.s)
          .slice(0, 5)
          .map((entry) => entry.p);
      },
      score: scorerFor(level),
    },
    PICKER_LEVELS,
  );

interface Plan {
  readonly turn: number;
  readonly since: number;
  placement: Placement | null;
}

/**
 * Heuristic placer. On its turn it waits its thinking time, scores spots and turns with the
 * core's landing geometry (support width, centre offset, flatness; the hard bot also thinks about
 * the rival's next piece), then turns, slides and drops through the same actions a player has.
 */
export const createStackBot = (): Bot<StackView, StackAction | null> => {
  let plan: Plan | null = null;
  const pickers = {
    1: pickerFor(1, STACK_LEVELS[1].spots),
    2: pickerFor(2, STACK_LEVELS[2].spots),
    3: pickerFor(3, STACK_LEVELS[3].spots),
  } as const;
  return {
    reset() {
      plan = null;
    },
    pick(view: StackView, rng: Rng, level: BotLevel): StackAction | null {
      const hover = view.hover;
      if (view.phase !== "turn" || view.active !== view.you || hover === null) return null;
      if (plan === null || plan.turn !== view.turn)
        plan = { turn: view.turn, since: view.tick, placement: null };
      const setting = STACK_LEVELS[level];
      if (view.tick - plan.since < setting.thinkSteps) return null;
      if (plan.placement === null) {
        const chosen = pickers[level].pick(view, rng, level);
        const careless = rng.chance(setting.carelessChance);
        const shift = careless ? (rng.chance(0.5) ? 1 : -1) * setting.carelessOffset : 0;
        plan.placement = {
          ...chosen,
          x: Math.min(HOVER_MAX_X, Math.max(HOVER_MIN_X, chosen.x + shift)),
        };
      }
      const goal = plan.placement;
      if (hover.turns !== goal.turns) return { type: "rotate" };
      if (Math.abs(hover.targetX - goal.x) > 0.01) return { type: "slide", x: goal.x };
      return Math.abs(hover.x - goal.x) <= 0.25 ? { type: "drop" } : null;
    },
  };
};
