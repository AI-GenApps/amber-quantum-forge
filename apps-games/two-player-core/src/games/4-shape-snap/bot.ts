import type { Rng } from "@web-games/kit";
import { createReactorBot, type ReactionLevel, type ReactorModel } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { correctIndex, relation, TRAY_SIZE } from "./items";
import type { SnapAction, SnapView } from "./state";

export interface SnapBotLevel {
  /** Mean and spread of the time to find the answer, in steps (60 per second). */
  readonly meanTicks: number;
  readonly spreadTicks: number;
  /** Chance the bot taps a wrong item. */
  readonly wrong: number;
  /** Chance the bot gives no answer to a card at all. */
  readonly lapse: number;
}

/** Easy 1.9 s, medium 1.2 s, hard 0.8 s; each "none" card costs 0.15 s (9 steps) more to search. */
export const SNAP_BOT_LEVELS: LevelTable<SnapBotLevel> = {
  1: { meanTicks: 114, spreadTicks: 30, wrong: 0.12, lapse: 0.05 },
  2: { meanTicks: 72, spreadTicks: 21, wrong: 0.06, lapse: 0.02 },
  3: { meanTicks: 48, spreadTicks: 12, wrong: 0.02, lapse: 0 },
};

export const SEARCH_COST_TICKS = 9;

const reactionTable = (
  extra: number,
  levels: LevelTable<SnapBotLevel>,
): LevelTable<ReactionLevel> => ({
  1: { meanTicks: levels[1].meanTicks + extra, spreadTicks: levels[1].spreadTicks, lapse: 0 },
  2: { meanTicks: levels[2].meanTicks + extra, spreadTicks: levels[2].spreadTicks, lapse: 0 },
  3: { meanTicks: levels[3].meanTicks + extra, spreadTicks: levels[3].spreadTicks, lapse: 0 },
});

/** True when the tray has no item equal to a card item, so the answer is the one absent item. */
export const isNoneCard = (view: SnapView): boolean =>
  !view.tray.some((item) => relation(view.card, item) === "same");

/** The tap the bot makes once it reacts: the answer, a wrong item, or nothing at all. */
const respond = (view: SnapView, rng: Rng, setting: SnapBotLevel): SnapAction | null => {
  if (rng.chance(setting.lapse)) return null;
  const answer = correctIndex(view.card, view.tray);
  if (answer < 0 || !rng.chance(setting.wrong)) return { tap: answer < 0 ? 0 : answer };
  const others = Array.from({ length: TRAY_SIZE }, (_, i) => i).filter((i) => i !== answer);
  return { tap: rng.pick(others) };
};

/**
 * Reaction-delay bot (class E). The cue is a card that is open while the bot is not locked out;
 * a wrong tap starts a new cue, so the bot tries again once its lockout ends. It works out the
 * answer from the public card and tray with `correctIndex`, waits a reaction time, then taps once
 * through the normal `{ tap }` action. Make one per seat: it holds a reaction timer.
 */
export const createSnapBot = (
  levels: LevelTable<SnapBotLevel> = SNAP_BOT_LEVELS,
): Bot<SnapView, SnapAction | null> => {
  // The adapter does not pass the level to `respond`, so the wrapper records it for each pick.
  let current: BotLevel = 2;
  const model = (extra: number): ReactorModel<SnapView, SnapAction | null> => ({
    levels: reactionTable(extra, levels),
    cue: (view) =>
      view.phase === "open" && view.locks[view.you] === 0
        ? `${view.dealt}:${view.faults[view.you]}`
        : null,
    tick: (view) => view.age,
    respond: (view, rng) => respond(view, rng, levels[current]),
  });
  const plain = createReactorBot(model(0));
  const searching = createReactorBot(model(SEARCH_COST_TICKS));
  return {
    reset() {
      plain.reset?.();
      searching.reset?.();
    },
    pick(view, rng, level) {
      current = level;
      return (isNoneCard(view) ? searching : plain).pick(view, rng, level);
    },
  };
};
