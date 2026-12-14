import type { Rng } from "@web-games/kit";

/** Bot strength: 1 easy, 2 medium, 3 hard. Every bot reads the level, none ignores it. */
export const BOT_LEVELS = [1, 2, 3] as const;
export type BotLevel = (typeof BOT_LEVELS)[number];

export const BOT_LEVEL_NAMES: Readonly<Record<BotLevel, string>> = {
  1: "Easy",
  2: "Medium",
  3: "Hard",
};

/** One value per bot level. */
export type LevelTable<T> = Readonly<Record<BotLevel, T>>;

export const isBotLevel = (value: unknown): value is BotLevel =>
  value === 1 || value === 2 || value === 3;

/**
 * A bot chooses the same action a player could submit, from the same state a player sees.
 * It gets a seeded rng for tie-breaks and mistakes, never a way around the rules.
 *
 * `S` is what the bot sees: the per-seat view, not the full state, so it cannot read hidden
 * information. Real-time bots are asked once per fixed step; a `null` action means "do nothing
 * this step". Bots that remember things (a reaction timer) implement `reset`, which the match
 * runner calls at the start of every round.
 */
export interface Bot<S, A> {
  pick(state: S, rng: Rng, level: BotLevel): A;
  reset?(): void;
}
