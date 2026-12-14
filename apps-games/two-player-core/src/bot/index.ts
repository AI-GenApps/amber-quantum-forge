import type { Rng } from "@web-games/kit";

/** Bot strength: 1 easy, 2 medium, 3 hard. Every bot reads the level, none ignores it. */
export const BOT_LEVELS = [1, 2, 3] as const;
export type BotLevel = (typeof BOT_LEVELS)[number];

/**
 * A bot chooses the same action a player could submit, from the same state a player sees.
 * It gets a seeded rng for tie-breaks and mistakes, never a way around the rules.
 */
export interface Bot<S, A> {
  pick(state: S, rng: Rng, level: BotLevel): A;
}
