import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { counterOf, PICKS, type Pick, type RpsAction } from "./rules";
import type { RpsView } from "./state";

export interface RpsBotLevel {
  /** Earliest and latest step in the pick span at which the bot locks a choice. */
  readonly lockFrom: number;
  readonly lockTo: number;
  /** Chance the bot never locks in a throw. */
  readonly miss: number;
  /** Chance the bot plays its read of the rival instead of a random choice. */
  readonly read: number;
}

/**
 * Easy locks 1.1 to 2.2 s in and misses 6% of throws; medium 0.8 to 1.8 s and 2%; hard 0.6 to
 * 1.4 s and never. A lock that lands after the 2.1 s span closes counts as no pick, so easy also
 * runs out of time now and then.
 */
export const RPS_BOT_LEVELS: LevelTable<RpsBotLevel> = {
  1: { lockFrom: 66, lockTo: 132, miss: 0.06, read: 0 },
  2: { lockFrom: 48, lockTo: 108, miss: 0.02, read: 0.4 },
  3: { lockFrom: 36, lockTo: 84, miss: 0, read: 0.6 },
};

/** How many revealed rival choices the bot remembers. */
const MEMORY = 40;

const tally = (picks: readonly Pick[]): Record<Pick, number> => {
  const counts: Record<Pick, number> = { rock: 0, paper: 0, scissors: 0 };
  for (const pick of picks) counts[pick] += 1;
  return counts;
};

/** The most frequent entry of `counts`; ties go to the rng. Null when nothing was counted. */
const likeliest = (counts: Record<Pick, number>, rng: Rng): Pick | null => {
  const top = Math.max(...PICKS.map((p) => counts[p]));
  return top === 0 ? null : rng.pick(PICKS.filter((p) => counts[p] === top));
};

/** Expected next rival choice: what usually follows its last choice, else its overall habit. */
const predict = (history: readonly Pick[], level: BotLevel, rng: Rng): Pick | null => {
  const last = history.at(-1);
  if (last === undefined) return null;
  if (level === 2) return last;
  const followers = history.slice(1).filter((_, i) => history[i] === last);
  return likeliest(tally(followers), rng) ?? likeliest(tally(history), rng);
};

interface Plan {
  readonly key: string;
  readonly lockAt: number;
  readonly choice: Pick | null;
}

/**
 * Bot class E. It chooses from public information only: the rival's choices it saw revealed
 * earlier in the match, never the rival's current lock. It acts through the normal `{ pick }`
 * action. Make one instance per seat: it keeps a memory of the rival, and `reset` (called every
 * round) keeps that memory on purpose so it can learn across the rounds of a match.
 */
export const createRpsBot = (
  levels: LevelTable<RpsBotLevel> = RPS_BOT_LEVELS,
): Bot<RpsView, RpsAction | null> => {
  let history: Pick[] = [];
  let rounds = 0;
  let plan: Plan | null = null;
  let recorded: string | null = null;

  const remember = (view: RpsView, key: string): void => {
    const rival = view.you === "p1" ? "p2" : "p1";
    const seen = view.revealed?.[rival] ?? null;
    if (recorded === key || seen === null) return;
    recorded = key;
    history = [...history, seen].slice(-MEMORY);
  };

  const makePlan = (key: string, rng: Rng, level: BotLevel): Plan => {
    const setting = levels[level];
    const lockAt = rng.range(setting.lockFrom, setting.lockTo);
    const missed = rng.chance(setting.miss);
    const read = rng.chance(setting.read);
    const guess = read ? predict(history, level, rng) : null;
    const choice = guess === null ? rng.pick(PICKS) : counterOf(guess);
    return { key, lockAt, choice: missed ? null : choice };
  };

  return {
    reset() {
      rounds += 1;
      plan = null;
      recorded = null;
    },
    pick(view, rng, level) {
      const key = `${rounds}:${view.throwNo}`;
      if (view.phase !== "pick") {
        remember(view, key);
        return null;
      }
      if (view.own !== null) return null;
      if (plan === null || plan.key !== key) plan = makePlan(key, rng, level);
      if (plan.choice === null || view.tick < plan.lockAt) return null;
      return { pick: plan.choice };
    },
  };
};
