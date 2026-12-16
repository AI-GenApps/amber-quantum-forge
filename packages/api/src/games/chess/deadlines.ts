/// Chess's due moments for the match service (`match_deadlines`): when a match next needs the
/// server (the clock or first-move window runs out, an untimed game goes 72 h without a move, a
/// bot's reply is due), when a quick-match ticket may be paired again, bot-filled or expires, and
/// when an unfilled room expires. Pure functions of the stored rows, so the service derives them
/// from every row a transaction touched and the advance handler recomputes them after acting.
import {
  type BotFillPolicy,
  botFillDecision,
  botFillWaitMs,
  CHESS_BOT_FILL_POLICY,
  chessThinkProfile,
  type DeadlineKey,
  type DeadlineRef,
  thinkTimeMs,
} from "@repo/match-core";
import { isBotColor } from "./bot-seat";
import {
  type ChessMatchRecord,
  type ChessRoomRecord,
  type ChessTicketRecord,
  TICKET_PAIR_RETRY_MS,
  TICKET_TTL_MS,
  UNTIMED_INACTIVITY_MS,
} from "./contracts";
import { colorToMove, plyOf, replay } from "./game-ops";

export const CHESS_GAME_ID = "chess";

/** The queue name a chess ticket reports to the core bot-fill policy. */
const CHESS_QUEUE = "chess-quick";

export function chessDeadlineKey(kind: DeadlineKey["kind"], id: string): DeadlineKey {
  return { gameId: CHESS_GAME_ID, kind, id };
}

function chessDeadlineRef(
  kind: DeadlineKey["kind"],
  id: string,
  dueMs: number,
  version: number,
): DeadlineRef {
  return { ...chessDeadlineKey(kind, id), dueAt: new Date(dueMs).toISOString(), version };
}

// ---- bot-fill policy ------------------------------------------------------------------

/**
 * The bot-fill policy in force: the core Chess policy (20-35 s, unrated quick matches only).
 * `CHESS_MATCHMAKING_BOT_FILL_SECONDS` (a positive number) fixes the wait for every ticket and
 * `CHESS_BOT_FILL_DISABLED=1` switches bots off, mirroring Ludo's overrides.
 */
export function chessBotFillPolicy(
  env: Record<string, string | undefined> = process.env,
): BotFillPolicy {
  if (env.CHESS_BOT_FILL_DISABLED === "1" || env.CHESS_BOT_FILL_DISABLED === "true") {
    return { ...CHESS_BOT_FILL_POLICY, enabled: false };
  }
  const seconds = Number(env.CHESS_MATCHMAKING_BOT_FILL_SECONDS);
  if (env.CHESS_MATCHMAKING_BOT_FILL_SECONDS && Number.isFinite(seconds) && seconds > 0) {
    return { enabled: true, minWaitMs: seconds * 1000, maxWaitMs: seconds * 1000 };
  }
  return CHESS_BOT_FILL_POLICY;
}

type TicketFields = Pick<ChessTicketRecord, "id" | "uid" | "rated" | "rating" | "createdAt">;

function toCoreTicket(ticket: TicketFields) {
  return {
    id: ticket.id,
    gameId: CHESS_GAME_ID,
    queue: CHESS_QUEUE,
    subject: ticket.uid,
    rating: ticket.rating,
    createdAtMs: ticket.createdAt.getTime(),
    staked: false,
    // Rated tickets are refused by the core whatever the flags say; only unrated play has bots.
    rated: ticket.rated,
    allowBots: !ticket.rated,
  };
}

/** Whether `ticket` may be completed with a bot at `nowMs`. Rated tickets never are. */
export function chessBotFillDue(
  ticket: TicketFields,
  policy: BotFillPolicy,
  nowMs: number,
): boolean {
  return botFillDecision(toCoreTicket(ticket), policy, nowMs).fill;
}

/** Epoch ms an unrated ticket becomes ready for a bot, or `null` for one bots may never fill. */
export function chessBotFillReadyAtMs(ticket: TicketFields, policy: BotFillPolicy): number | null {
  if (ticket.rated || !policy.enabled) return null;
  return ticket.createdAt.getTime() + botFillWaitMs({ id: ticket.id }, policy);
}

// ---- bot think time -------------------------------------------------------------------

/**
 * How long the bot thinks before it replies in the turn that began at `match.turnStartedAt`:
 * a log-normal draw scaled to its clock and the position's branching (more legal moves, longer
 * think), seeded by match and ply so a retried request reproduces it. Never above half of the
 * bot's remaining clock, so thinking never flags it.
 */
export function botThinkMs(match: ChessMatchRecord): number {
  const ply = plyOf(match);
  const botMs = match.botColor === "white" ? match.whiteMs : match.blackMs;
  const timed = match.baseSeconds > 0 && ply >= 2;
  const moveCount = replay(match).legalMoves().length;
  const profile = chessThinkProfile({
    remainingMs: timed ? botMs : null,
    complexity: Math.min(1, moveCount / 45),
  });
  const think = thinkTimeMs(`${match.id}:${ply}`, profile);
  return timed ? Math.min(think, Math.floor(botMs / 2)) : think;
}

/** Epoch ms the bot's reply is due, or `null` when it is not the bot's turn (or the game is over). */
export function botMoveDueMs(match: ChessMatchRecord): number | null {
  if (match.status !== "active" || match.botColor === null) return null;
  if (!isBotColor(match, colorToMove(match))) return null;
  return match.turnStartedAt.getTime() + botThinkMs(match);
}

// ---- deadline rows --------------------------------------------------------------------

/** When an untimed game with at least two plies is ended for inactivity, or `null`. */
export function inactivityDeadlineMs(match: ChessMatchRecord): number | null {
  if (match.status !== "active" || match.baseSeconds > 0 || plyOf(match) < 2) return null;
  return match.turnStartedAt.getTime() + UNTIMED_INACTIVITY_MS;
}

/**
 * The next moment `match` needs the server: the earliest of its clock (or first-move window),
 * the inactivity limit of an untimed game and a bot's reply. The deadline version is the match's
 * event sequence, which grows with every change.
 */
export function chessMatchDeadline(match: ChessMatchRecord): DeadlineRef | null {
  if (match.status !== "active") return null;
  const candidates = [
    match.deadlineAt?.getTime() ?? null,
    inactivityDeadlineMs(match),
    botMoveDueMs(match),
  ].filter((value): value is number => value !== null && Number.isFinite(value));
  if (candidates.length === 0) return null;
  return chessDeadlineRef("match", match.id, Math.min(...candidates), match.seq);
}

/**
 * A waiting ticket's next due moment: the earliest of its expiry, its bot-fill time (unrated
 * tickets only) and the next pairing retry. Any other status needs none.
 */
export function chessTicketDeadline(
  ticket: ChessTicketRecord,
  nowMs: number,
  policy: BotFillPolicy,
): DeadlineRef | null {
  if (ticket.status !== "waiting") return null;
  const expiresMs = ticket.createdAt.getTime() + TICKET_TTL_MS;
  const fillMs = chessBotFillReadyAtMs(ticket, policy);
  const dueMs = Math.min(
    expiresMs,
    fillMs ?? Number.POSITIVE_INFINITY,
    nowMs + TICKET_PAIR_RETRY_MS,
  );
  return chessDeadlineRef("ticket", ticket.id, dueMs, 0);
}

/** An open room falls due when it expires; any other status needs none. */
export function chessRoomDeadline(room: ChessRoomRecord): DeadlineRef | null {
  if (room.status !== "open") return null;
  return chessDeadlineRef("room", room.code, room.expiresAt.getTime(), 0);
}
