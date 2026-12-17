import type { Bot, LevelTable } from "../../bot/types";
import type { SnakesAction, SnakesView } from "./types";

/** Seconds the bot waits before it rolls, per level; the match runner turns it into steps. */
export const BOT_PACE_SECONDS: LevelTable<number> = { 1: 1.4, 2: 0.9, 3: 0.5 };

export const BOT_THINK_TICKS: LevelTable<number> = {
  1: Math.round(BOT_PACE_SECONDS[1] * 60),
  2: Math.round(BOT_PACE_SECONDS[2] * 60),
  3: Math.round(BOT_PACE_SECONDS[3] * 60),
};

/**
 * Scripted bot (class E). The only action is "roll", so strength is not a factor: the levels differ
 * in pacing alone (`BOT_THINK_TICKS`). The die is rolled inside `apply`, so the bot never sees a
 * future value; it answers "roll" on its turn and nothing otherwise.
 */
export const snakesBot: Bot<SnakesView, SnakesAction | null> = {
  pick: (view) => (view.winner === null && view.turn === view.you ? { type: "roll" } : null),
};
