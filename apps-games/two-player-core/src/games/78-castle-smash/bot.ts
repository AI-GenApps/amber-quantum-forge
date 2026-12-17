import type { Rng } from "@web-games/kit";
import { createReactorBot, type ReactionLevel } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { CASTLE_SKILL, mostDangerous, type Plan, planShot, reachable } from "./plan";
import type { CastleAction, CastleView } from "./types";

/** Reaction 0.4 s, 0.25 s and 0.15 s; the reactor never goes under its 8-step floor. */
export const CASTLE_REACTION: LevelTable<ReactionLevel> = {
  1: { meanTicks: 24, spreadTicks: 8, lapse: 0.05 },
  2: { meanTicks: 15, spreadTicks: 6, lapse: 0.02 },
  3: { meanTicks: 9, spreadTicks: 2, lapse: 0 },
};

/**
 * Scripted reactor (class E). The cue is the most dangerous soldier; after the level's reaction
 * time the bot presses, and it lifts when the planned hold is reached, the same two inputs a
 * finger sends. Make one per seat: it remembers its plan.
 */
export const createCastleBot = (
  levels: LevelTable<ReactionLevel> = CASTLE_REACTION,
): Bot<CastleView, CastleAction | null> => {
  let plan: Plan | null = null;
  let level: BotLevel = 2;

  const reactor = createReactorBot<CastleView, CastleAction>({
    levels,
    tick: (view) => view.tick,
    cue: (view) => {
      if (view.cannon.held) return null;
      if (view.cannon.reload > 0 && !CASTLE_SKILL[level].earlyCharge) return null;
      const target = mostDangerous(view);
      return target === null ? null : `${target.id}:${view.cannon.shots}`;
    },
    respond: (view, rng: Rng) => {
      const skill = CASTLE_SKILL[level];
      const options = reachable(view);
      const first = options[0];
      if (first === undefined) return { type: "charge", on: true };
      const target = rng.chance(skill.wrongTarget) ? rng.pick(options) : first;
      plan = planShot(view, target, skill, rng);
      return { type: "charge", on: true };
    },
  });

  return {
    pick(view, rng, wanted) {
      level = wanted;
      if (view.winner !== null) return null;
      if (view.cannon.held) {
        const hold = plan?.hold ?? 1;
        return view.cannon.charge >= hold ? { type: "charge", on: false } : null;
      }
      return reactor.pick(view, rng, wanted);
    },
    reset() {
      plan = null;
      reactor.reset?.();
    },
  };
};

export const castleBot = createCastleBot();
