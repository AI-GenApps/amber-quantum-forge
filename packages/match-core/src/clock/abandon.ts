export type AbandonAction = "none" | "forfeit" | "abandon";

export interface AbandonPolicy {
  /** How long a disconnected player may stay away before the match reacts (ms). */
  graceMs: number;
}

export const DEFAULT_ABANDON_POLICY: AbandonPolicy = { graceMs: 60_000 };

export interface DisconnectContext {
  /** Epoch ms the player was last seen, `null` while connected. */
  disconnectedSinceMs: number | null;
  /** Another human is still connected to the match. */
  otherHumansConnected: boolean;
}

/**
 * What to do about a disconnected player. Within the grace window nothing
 * happens. Past it, the disconnected seat forfeits when an opponent is still
 * there to receive the win, and the match is abandoned when nobody is left.
 */
export function abandonDecision(
  policy: AbandonPolicy,
  context: DisconnectContext,
  nowMs: number,
): AbandonAction {
  if (context.disconnectedSinceMs === null) return "none";
  if (nowMs - context.disconnectedSinceMs < policy.graceMs) return "none";
  return context.otherHumansConnected ? "forfeit" : "abandon";
}
