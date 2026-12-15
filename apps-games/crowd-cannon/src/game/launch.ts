import {
  type Battle,
  campaignSeed,
  DAILY_OPTIONS,
  dailySeed,
  levelOf,
  levelOptions,
  loadoutOf,
  newGame,
  type Options,
  type Save,
} from "@web-games/crowd-cannon-core";
import type { BattleRequest } from "../app/routes";
import { createStressBattle } from "../dev/stress";

export type BattleMode = "level" | "daily" | "practice" | "stress";

/** Everything the battle screen needs to start (and restart) one run. */
export interface Launch {
  readonly mode: BattleMode;
  readonly battle: Battle;
  readonly seed: number;
  readonly options: Options;
  /** Campaign level 1..60, 0 for a daily or the stress level. */
  readonly levelId: number;
  readonly world: number;
  readonly title: string;
  /** The UTC date the run was started on (it picks the daily board). */
  readonly date: string;
  /** Best stars the player had on this level before the run. */
  readonly previousStars: number;
}

const WORLD_NAMES = ["Mossglow Meadows", "Cinder Quarry", "Drowned Reach", "Frostspire Crown"];

export const worldName = (world: number): string => WORLD_NAMES[world - 1] ?? "The Murk";

/** Builds a fresh battle for a request: the same seed, options and loadout always give the same run. */
export const prepareBattle = (request: BattleRequest, progress: Save, today: string): Launch => {
  if (request.kind === "stress") {
    const battle = createStressBattle();
    return {
      mode: "stress",
      battle,
      seed: battle.seed,
      options: {},
      levelId: 0,
      world: 4,
      title: "Stress test",
      date: today,
      previousStars: 0,
    };
  }
  if (request.kind === "daily") {
    const seed = dailySeed(today);
    const battle = newGame(seed, DAILY_OPTIONS);
    return {
      mode: request.scored ? "daily" : "practice",
      battle,
      seed,
      options: DAILY_OPTIONS,
      levelId: 0,
      world: battle.level.world,
      title: request.scored ? "Daily challenge" : "Daily practice",
      date: today,
      previousStars: 0,
    };
  }
  const level = levelOf(request.level);
  const seed = campaignSeed(level.id);
  const options = levelOptions(level.id, loadoutOf(progress));
  return {
    mode: "level",
    battle: newGame(seed, options),
    seed,
    options,
    levelId: level.id,
    world: level.world,
    title: `Level ${level.id}`,
    date: today,
    previousStars: progress.stars[level.id - 1] ?? 0,
  };
};
