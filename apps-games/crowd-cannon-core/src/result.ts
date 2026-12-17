import { WON } from "./constants";
import { scoreOf } from "./core";
import { coinsFor } from "./economy";
import type { Battle, BattleResult } from "./types";

/**
 * What a finished (or running) battle is worth: won, stars (0 to 3), ticks, survivors, integrity,
 * the leaderboard score and the coins a campaign win pays. `previousStars` is the best stars the
 * player had on this level and `mint` the Coin Mint level; a daily (level id 0) pays no level coins.
 */
export const resultOf = (b: Battle, previousStars = 0, mint = 0): BattleResult => {
  const won = b.status === WON;
  return {
    won,
    stars: won ? b.stars : 0,
    ticks: b.status === 0 ? b.tick : b.endTick,
    survivors: won ? b.survivors : 0,
    integrity: Math.max(0, b.integrity),
    score: scoreOf(b),
    coins: won && b.level.id > 0 ? coinsFor(b.level.id, b.stars, previousStars, mint) : 0,
  };
};
