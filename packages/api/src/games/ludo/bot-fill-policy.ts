/// Ludo's bot-fill decision on top of the shared match-core policy (`bot-policy.md`): free
/// matchmaking tickets only, never a coin-stake ticket, after a per-ticket jittered wait.
import {
  type BotFillDecision,
  type BotFillPolicy,
  botFillDecision,
  botFillWaitMs,
  LUDO_BOT_FILL_POLICY,
  type MatchTicket,
} from "@repo/match-core";
import type { LudoMatchmakingTicketRow } from "./store";

/** The queue name every Ludo ticket reports to the core policy (Ludo groups tickets itself). */
const LUDO_QUEUE = "ludo";

/**
 * The bot-fill policy in force. `LUDO_MATCHMAKING_BOT_FILL_SECONDS`, when set to a positive
 * number, keeps working as before: every ticket then waits exactly that long (no jitter).
 * Unset, the core policy applies (a wait drawn from 15-28 s per ticket).
 */
export function ludoBotFillPolicy(
  env: Record<string, string | undefined> = process.env,
): BotFillPolicy {
  const seconds = Number(env.LUDO_MATCHMAKING_BOT_FILL_SECONDS);
  if (env.LUDO_MATCHMAKING_BOT_FILL_SECONDS && Number.isFinite(seconds) && seconds > 0) {
    return { enabled: true, minWaitMs: seconds * 1000, maxWaitMs: seconds * 1000 };
  }
  return LUDO_BOT_FILL_POLICY;
}

type TicketFields = Pick<
  LudoMatchmakingTicketRow,
  "ticketId" | "subject" | "createdAt" | "coinTier"
>;

function toCoreTicket(ticket: TicketFields): MatchTicket {
  return {
    id: ticket.ticketId,
    gameId: "ludo",
    queue: LUDO_QUEUE,
    subject: ticket.subject,
    rating: 0,
    createdAtMs: Date.parse(ticket.createdAt),
    // A coin table is staked: the core refuses bots there whatever the flags say.
    staked: ticket.coinTier !== null,
    rated: false,
    allowBots: ticket.coinTier === null,
  };
}

/** Whether `ticket` may be completed with bots at `nowMs`. */
export function ludoBotFillDecision(
  ticket: TicketFields,
  nowMs: number,
  policy: BotFillPolicy = ludoBotFillPolicy(),
): BotFillDecision {
  return botFillDecision(toCoreTicket(ticket), policy, nowMs);
}

/** Epoch ms a free ticket becomes ready for a bot, or `null` for a ticket bots may never fill. */
export function ludoBotFillReadyAtMs(
  ticket: TicketFields,
  policy: BotFillPolicy = ludoBotFillPolicy(),
): number | null {
  if (ticket.coinTier !== null || !policy.enabled) return null;
  return Date.parse(ticket.createdAt) + botFillWaitMs({ id: ticket.ticketId }, policy);
}
