import { createReactorBot, type ReactionLevel } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { commonSymbols } from "./deal";
import type { SymbolView, TapAction } from "./types";

/** One bot level: reaction time in steps (60 a second), chance of a wrong tap, chance of no answer. */
export interface FinderLevel {
  readonly meanTicks: number;
  readonly spreadTicks: number;
  readonly wrong: number;
  readonly lapse: number;
}

export const FINDER_LEVELS: LevelTable<FinderLevel> = {
  1: { meanTicks: 156, spreadTicks: 42, wrong: 0.15, lapse: 0.08 },
  2: { meanTicks: 96, spreadTicks: 24, wrong: 0.08, lapse: 0.03 },
  3: { meanTicks: 60, spreadTicks: 15, wrong: 0.03, lapse: 0 },
};

const asReaction = (level: FinderLevel): ReactionLevel => ({
  meanTicks: level.meanTicks,
  spreadTicks: level.spreadTicks,
  lapse: 0,
});

/**
 * Class E bot: finds the one symbol both cards show (what a player does by eye), waits its
 * reaction time, then taps it on its own card, or a wrong symbol at the level's error rate, or
 * nothing at all on a lapse. After a wrong tap it waits out the lockout and tries again. It
 * reads only the view. Each seat needs its own instance.
 */
export const createSymbolBot = (
  levels: LevelTable<FinderLevel> = FINDER_LEVELS,
): Bot<SymbolView, TapAction | null> => {
  let level: BotLevel = 2;
  const reactor = createReactorBot<SymbolView, TapAction | null>({
    // A new key (a new deal, or a new wrong tap) is a new cue; none while locked out or between deals.
    cue: (view) =>
      view.phase === "open" && view.locked[view.you] === 0
        ? `${view.dealIndex}:${view.wrongTaps[view.you]}`
        : null,
    tick: (view) => view.tick,
    respond: (view, rng) => {
      const setting = levels[level];
      if (rng.chance(setting.lapse)) return null;
      const own = view.cards[view.you].map((placed) => placed.symbol);
      const rival = view.cards[view.you === "p1" ? "p2" : "p1"];
      const [shared] = commonSymbols(view.cards[view.you], rival);
      if (shared === undefined) return null;
      if (!rng.chance(setting.wrong)) return { type: "tap", symbol: shared };
      return { type: "tap", symbol: rng.pick(own.filter((symbol) => symbol !== shared)) };
    },
    levels: {
      1: asReaction(levels[1]),
      2: asReaction(levels[2]),
      3: asReaction(levels[3]),
    },
  });
  return {
    reset: () => reactor.reset?.(),
    pick(view, rng, next) {
      level = next;
      return reactor.pick(view, rng, next);
    },
  };
};
