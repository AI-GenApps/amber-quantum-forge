import { createRng } from "../bots/prng";
import type { MatchTicket } from "./types";

export interface BotFillPolicy {
  /** Master switch for the queue. */
  enabled: boolean;
  /** Shortest wait before a bot may fill (ms). */
  minWaitMs: number;
  /** Longest wait before a bot fills (ms). The per-ticket wait is jittered inside the range. */
  maxWaitMs: number;
}

/**
 * Ludo free matchmaking: a uniform 15-28 s wait (mean 21.5 s). The current
 * Ludo service also honours an env override (`LUDO_MATCHMAKING_BOT_FILL_SECONDS`);
 * the Ludo adapter builds its policy from that value when it is set.
 */
export const LUDO_BOT_FILL_POLICY: BotFillPolicy = {
  enabled: true,
  minWaitMs: 15_000,
  maxWaitMs: 28_000,
};

/** Chess unrated quick match: 20-35 s. */
export const CHESS_BOT_FILL_POLICY: BotFillPolicy = {
  enabled: true,
  minWaitMs: 20_000,
  maxWaitMs: 35_000,
};

export type BotFillRefusal = "disabled" | "bots_not_allowed" | "staked" | "rated";

export type BotFillDecision =
  | { fill: false; reason: BotFillRefusal }
  | { fill: false; reason: "waiting"; readyAtMs: number }
  | { fill: true; reason: "ready"; readyAtMs: number };

/** How long this ticket waits before a bot may fill. Deterministic per ticket id. */
export function botFillWaitMs(ticket: Pick<MatchTicket, "id">, policy: BotFillPolicy): number {
  const span = Math.max(0, policy.maxWaitMs - policy.minWaitMs);
  return Math.round(policy.minWaitMs + createRng(`bot-fill:${ticket.id}`)() * span);
}

/**
 * Whether a waiting ticket should be completed with a bot now. Staked and
 * rated tickets are refused unconditionally (see `bot-policy.md`): the
 * refusal does not depend on the policy flags, so a misconfigured queue still
 * cannot put a bot in a coin or rated match.
 */
export function botFillDecision(
  ticket: MatchTicket,
  policy: BotFillPolicy,
  nowMs: number,
): BotFillDecision {
  if (ticket.staked) return { fill: false, reason: "staked" };
  if (ticket.rated) return { fill: false, reason: "rated" };
  if (!policy.enabled) return { fill: false, reason: "disabled" };
  if (!ticket.allowBots) return { fill: false, reason: "bots_not_allowed" };
  const readyAtMs = ticket.createdAtMs + botFillWaitMs(ticket, policy);
  if (nowMs < readyAtMs) return { fill: false, reason: "waiting", readyAtMs };
  return { fill: true, reason: "ready", readyAtMs };
}
