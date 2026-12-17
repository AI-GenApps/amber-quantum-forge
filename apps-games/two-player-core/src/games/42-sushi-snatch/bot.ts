import type { Rng } from "@web-games/kit";
import { createReactorBot, type ReactionLevel } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import type { DishView, SushiAction, SushiView } from "./types";

export interface SushiBotLevel extends ReactionLevel {
  /** Chance the bot taps a decoy when one is in its half. */
  readonly decoy: number;
}

/** Easy 0.9 s, medium 0.55 s, hard 0.35 s mean reaction, in steps. */
export const SUSHI_BOT_LEVELS: LevelTable<SushiBotLevel> = {
  1: { meanTicks: 54, spreadTicks: 15, lapse: 0.08, decoy: 0.1 },
  2: { meanTicks: 33, spreadTicks: 9, lapse: 0.03, decoy: 0.04 },
  3: { meanTicks: 21, spreadTicks: 5, lapse: 0, decoy: 0.01 },
};

const byLeft = (a: DishView, b: DishView): number => a.left - b.left || a.id - b.id;

/**
 * The dish the bot wants. Easy takes a rice ball with an even id first (about half of them),
 * else the lowest id. Medium and hard take the rice ball, then the dish closest to leaving the
 * half. Decoys are never a target.
 */
export const chooseTarget = (view: SushiView, level: BotLevel): DishView | null => {
  const food = view.dishes.filter((dish) => dish.mine && dish.kind !== "decoy");
  if (food.length === 0) return null;
  if (level === 1) {
    const lucky = food.filter((dish) => dish.kind === "rice" && dish.id % 2 === 0);
    return [...(lucky.length > 0 ? lucky : food)].sort((a, b) => a.id - b.id)[0] ?? null;
  }
  const rice = food.filter((dish) => dish.kind === "rice");
  return [...(rice.length > 0 ? rice : food)].sort(byLeft)[0] ?? null;
};

/**
 * Scripted reactor bot (class E). The cue is the dish it wants in its half; a new target starts a
 * new reaction time, so it never taps a dish sooner than that after it could target it. It taps
 * through the normal `{ type: "tap" }` action and never while locked out. Make one per seat.
 */
export const createSushiBot = (
  levels: LevelTable<SushiBotLevel> = SUSHI_BOT_LEVELS,
): Bot<SushiView, SushiAction | null> => {
  let current: BotLevel = 2;
  const inner = createReactorBot<SushiView, SushiAction | null>({
    levels,
    cue: (view) => {
      if (view.locks[view.you] > 0) return null;
      const target = chooseTarget(view, current);
      return target === null ? null : String(target.id);
    },
    tick: (view) => view.tick,
    respond: (view, rng: Rng) => {
      const target = chooseTarget(view, current);
      if (target === null) return null;
      const decoys = view.dishes.filter((dish) => dish.mine && dish.kind === "decoy");
      if (decoys.length > 0 && rng.chance(levels[current].decoy)) {
        return { type: "tap", dish: rng.pick(decoys).id };
      }
      return { type: "tap", dish: target.id };
    },
  });
  return {
    reset: () => inner.reset?.(),
    pick(view, rng, level) {
      current = level;
      return inner.pick(view, rng, level);
    },
  };
};
