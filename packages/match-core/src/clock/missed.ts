/** What the engine should do after a seat missed a turn deadline. */
export type MissedTurnAction = "none" | "takeover" | "forfeit";

export interface MissedTurnPolicy {
  /** Consecutive misses after which a bot plays the seat. `null`: never take over. */
  takeoverAfterMisses: number | null;
  /** Consecutive misses after which the seat forfeits. `null`: never forfeit. */
  forfeitAfterMisses: number | null;
}

/** Ludo: three misses hand the seat to a bot where bots are allowed, otherwise forfeit. */
export const LUDO_MISSED_TURN_POLICY: MissedTurnPolicy = {
  takeoverAfterMisses: 3,
  forfeitAfterMisses: 3,
};

/** Chess: a flagged clock ends the game at once; there is no takeover. */
export const CHESS_MISSED_TURN_POLICY: MissedTurnPolicy = {
  takeoverAfterMisses: null,
  forfeitAfterMisses: 1,
};

export interface MissedTurnContext {
  /** The match allows server bots to play a human's seat. */
  botsAllowed: boolean;
  /** Coin stake or wager: bots may never take over. */
  staked: boolean;
  /** Rated: bots may never take over. */
  rated: boolean;
  /**
   * The seat never acted in this match (never connected). Forfeits on the
   * first miss, e.g. a coin-table seat that never rolled.
   */
  neverActed?: boolean;
}

/**
 * Decision table for a missed turn. `misses` is the consecutive miss count
 * including the one just recorded.
 *
 * 1. A seat that never acted in a staked match forfeits on its first miss.
 * 2. Otherwise a bot takes over once `takeoverAfterMisses` is reached, but only
 *    when bots are allowed and the match is neither staked nor rated.
 * 3. Otherwise the seat forfeits once `forfeitAfterMisses` is reached.
 * 4. Otherwise nothing happens yet.
 */
export function onMissedTurn(
  policy: MissedTurnPolicy,
  misses: number,
  context: MissedTurnContext,
): MissedTurnAction {
  if (!Number.isInteger(misses) || misses < 1) {
    throw new RangeError(`misses must be an integer >= 1, got ${misses}`);
  }
  if (context.staked && context.neverActed) return "forfeit";
  const botsMayPlay = context.botsAllowed && !context.staked && !context.rated;
  if (botsMayPlay && policy.takeoverAfterMisses !== null && misses >= policy.takeoverAfterMisses) {
    return "takeover";
  }
  if (policy.forfeitAfterMisses !== null && misses >= policy.forfeitAfterMisses) {
    return "forfeit";
  }
  return "none";
}
