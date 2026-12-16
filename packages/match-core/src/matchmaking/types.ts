import type { GameId, QueueKey } from "../types";

/** A waiting player, as the matchmaking policy sees it. */
export interface MatchTicket {
  id: string;
  gameId: GameId;
  queue: QueueKey;
  /** Opaque identity of the player. Two tickets with one subject never pair. */
  subject: string;
  rating: number;
  /** When the ticket entered the queue (epoch ms). */
  createdAtMs: number;
  /** Coin stake or other real-value wager. Bots are never allowed. */
  staked: boolean;
  /** Counts toward ratings/leaderboards. Bots are never allowed. */
  rated: boolean;
  /** The player's queue permits server bots at all. */
  allowBots: boolean;
}

/** Widening rating window: starts at `base`, grows by `step` every `stepMs`, capped at `max`. */
export interface RatingWindowPolicy {
  base: number;
  step: number;
  stepMs: number;
  max: number;
}
