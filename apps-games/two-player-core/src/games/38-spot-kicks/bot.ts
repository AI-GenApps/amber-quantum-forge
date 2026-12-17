import type { Rng } from "@web-games/kit";
import { createHeuristicBot, type HeuristicLevel } from "../../bot/heuristic";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { ZONES } from "./constants";
import { mirrorZone } from "./rules";
import type { KickRecord, SpotAction, SpotView, Zone } from "./types";

/** Steps the bot waits after the whistle before it locks: the range, per level. */
export const THINK_TICKS: LevelTable<readonly [number, number]> = {
  1: [120, 180],
  2: [60, 120],
  3: [30, 90],
};

/** As kicker the bot leans on its counts; as keeper it follows them less closely at medium. */
const KICKER_LEVELS: LevelTable<HeuristicLevel> = {
  1: { noise: 0, random: 1 },
  2: { noise: 0.05, random: 0.15 },
  3: { noise: 0.05, random: 0.3 },
};
const KEEPER_LEVELS: LevelTable<HeuristicLevel> = {
  1: { noise: 0, random: 1 },
  2: { noise: 0.05, random: 0.4 },
  3: { noise: 0.05, random: 0.3 },
};

/** The last kicks of the rival that count double at the hard level. */
export const RECENT = 4;
/** A zone used this many times in a row (in one role) is avoided at the hard level. */
export const STREAK = 3;

const lastOf = <T>(items: readonly T[], count: number): readonly T[] => items.slice(-count);

/** Kicks where `seat` kicked, oldest first. */
const kicksBy = (view: SpotView, kicker: boolean): readonly KickRecord[] =>
  view.history.filter((record) => (record.kicker === view.you) === kicker);

/** The bot's own past choices in `role`, oldest first, in its own frame. */
const ownChoices = (view: SpotView, role: "kicker" | "keeper"): readonly Zone[] =>
  kicksBy(view, role === "kicker")
    .map((record) => (role === "kicker" ? record.kick : record.dive))
    .filter((zone): zone is Zone => zone !== null);

/**
 * How often the rival used each zone of the goal, in the kicker's frame: where the rival
 * kicked when the bot keeps, where the rival dived when the bot kicks. Recent uses count double
 * when `recent` is on.
 */
export const rivalCounts = (view: SpotView, recent: boolean): Record<Zone, number> => {
  const counts: Record<Zone, number> = { L: 0, C: 0, R: 0 };
  const rivalKicked = view.role === "keeper";
  const records = kicksBy(view, !rivalKicked);
  const latest = new Set(lastOf(records, RECENT));
  for (const record of records) {
    const zone = rivalKicked ? record.kick : record.diveInKickerFrame;
    if (zone !== null) counts[zone] += recent && latest.has(record) ? 2 : 1;
  }
  return counts;
};

const actionFor = (view: SpotView, zone: Zone): SpotAction =>
  view.role === "kicker" ? { type: "kick", zone } : { type: "dive", zone };

/** Where, in the kicker's frame, an action sends the ball or the keeper. */
const framed = (action: SpotAction): Zone =>
  action.type === "kick" ? action.zone : mirrorZone(action.zone);

/**
 * Bot class M: a heuristic scorer. It reads the public history of the rival's kicks and dives
 * (never the open lock), scores each zone and locks after a think delay. As kicker it prefers
 * the zone the rival dived to least; as keeper the zone the rival kicked to most.
 */
export const createSpotBot = (): Bot<SpotView, SpotAction | null> => {
  let level: BotLevel = 2;
  let span: string | null = null;
  let lockAt = 0;

  const scorer = (recent: boolean, levels: LevelTable<HeuristicLevel>) =>
    createHeuristicBot<SpotView, SpotAction>(
      {
        candidates: (view, rng: Rng) => {
          const all = ZONES.map((zone) => actionFor(view, zone));
          const own = ownChoices(view, view.role);
          const last = own[own.length - 1];
          if (level === 1 && last !== undefined && rng.chance(0.3)) return [actionFor(view, last)];
          const run = lastOf(own, STREAK);
          const streak = run.length === STREAK && run.every((zone) => zone === run[0]);
          if (level === 3 && streak) {
            return all.filter((action) => (action.zone as Zone) !== run[0]);
          }
          return all;
        },
        score: (view, action) => {
          const counts = rivalCounts(view, recent);
          const zone = framed(action);
          return view.role === "keeper" ? counts[zone] : -counts[zone];
        },
      },
      levels,
    );
  const plain = { kicker: scorer(false, KICKER_LEVELS), keeper: scorer(false, KEEPER_LEVELS) };
  const recency = { kicker: scorer(true, KICKER_LEVELS), keeper: scorer(true, KEEPER_LEVELS) };

  return {
    reset() {
      span = null;
    },
    pick(view, rng, botLevel) {
      level = botLevel;
      if (view.winner !== null || view.phase !== "commit" || view.locked[view.you]) return null;
      const key = `${view.kickIndex}:${view.replay}`;
      if (key !== span) {
        span = key;
        const [low, high] = THINK_TICKS[botLevel];
        lockAt = rng.range(low, high);
      }
      if (view.elapsed < lockAt) return null;
      const bots = botLevel === 3 ? recency : plain;
      return bots[view.role].pick(view, rng, botLevel);
    },
  };
};
