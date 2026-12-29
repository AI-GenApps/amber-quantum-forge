/// What a committed Ludo transaction must also tell the match service: the deadline rows that
/// say when a match, ticket or room next needs the server, and the lifecycle telemetry.
///
/// Both are derived here from the rows an operation changed, rather than queued by each of the
/// dozen code paths that change them, so no path can forget one: the stores (`DrizzleLudoStore`
/// writes them inside the same database transaction, `InMemoryLudoStore` into its in-memory
/// scheduler and telemetry) call `deriveSideEffects` with the state they loaded and the state
/// the operation left. What the rows cannot show (how long a bot-filled ticket waited) is queued
/// by the operation itself in `state.outbox` and appended unchanged.
import type { DeadlineKey, MatchTelemetryEvent } from "@repo/match-core";
import { LUDO_BOT_SUBJECT_PREFIX } from "./bot-mover";
import { coinTierOfMatch } from "./coin-forfeit";
import type { LudoEnvironment } from "./contracts";
import {
  LUDO_GAME_ID,
  ludoDeadlineKey,
  matchDeadline,
  roomDeadline,
  ticketDeadline,
} from "./deadlines";
import type { LudoDeadlineOp, LudoEventRow, LudoOutbox, LudoState } from "./store";

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

interface Keyed<T> {
  key: string;
  row: T;
}

function index<T>(rows: readonly T[], key: (row: T) => string): Map<string, Keyed<T>> {
  return new Map(rows.map((row) => [key(row), { key: key(row), row }]));
}

function deriveDeadlines(
  environment: LudoEnvironment,
  before: LudoState,
  after: LudoState,
): LudoDeadlineOp[] {
  const ops: LudoDeadlineOp[] = [];
  const push = (
    ref: ReturnType<typeof ticketDeadline>,
    key: DeadlineKey,
    existed: boolean,
  ): void => {
    if (ref) ops.push({ op: "upsert", ref });
    else if (existed) ops.push({ op: "clear", key });
  };

  const matchesBefore = index(before.matches, (m) => m.matchId);
  const matchIdsAfter = new Set(after.matches.map((m) => m.matchId));
  for (const row of after.matches) {
    const prior = matchesBefore.get(row.matchId)?.row;
    if (prior && (same(prior, row) || (row.friendTableId && prior.revision === row.revision)))
      continue;
    push(
      matchDeadline(environment, after, row, coinTierOfMatch(after, row.matchId) !== null),
      ludoDeadlineKey(environment, "match", row.matchId),
      !!prior,
    );
  }
  for (const { row } of Array.from(matchesBefore.values())) {
    if (!matchIdsAfter.has(row.matchId))
      ops.push({ op: "clear", key: ludoDeadlineKey(environment, "match", row.matchId) });
  }

  const ticketsBefore = index(before.matchmakingTickets, (t) => t.ticketId);
  const ticketIdsAfter = new Set(after.matchmakingTickets.map((t) => t.ticketId));
  for (const row of after.matchmakingTickets) {
    const prior = ticketsBefore.get(row.ticketId)?.row;
    if (prior && same(prior, row)) continue;
    push(
      ticketDeadline(environment, row),
      ludoDeadlineKey(environment, "ticket", row.ticketId),
      !!prior,
    );
  }
  for (const { row } of Array.from(ticketsBefore.values())) {
    if (!ticketIdsAfter.has(row.ticketId)) {
      ops.push({ op: "clear", key: ludoDeadlineKey(environment, "ticket", row.ticketId) });
    }
  }

  const roomsBefore = index(before.rooms, (r) => r.roomCode);
  const roomCodesAfter = new Set(after.rooms.map((r) => r.roomCode));
  for (const row of after.rooms) {
    const prior = roomsBefore.get(row.roomCode)?.row;
    if (prior && same(prior, row)) continue;
    push(
      roomDeadline(environment, row),
      ludoDeadlineKey(environment, "room", row.roomCode),
      !!prior,
    );
  }
  for (const { row } of Array.from(roomsBefore.values())) {
    if (!roomCodesAfter.has(row.roomCode)) {
      ops.push({ op: "clear", key: ludoDeadlineKey(environment, "room", row.roomCode) });
    }
  }
  return ops;
}

/**
 * Difficulty label of a match whose only bot seats are human seats the server took over after
 * missed turns. Those seats carry a stored `medium` difficulty (the sweep sets it), so they are
 * told apart from matchmaking bot fills by subject, not by difficulty.
 */
const TAKEOVER_DIFFICULTY = "takeover";

/**
 * What the admin page needs to tune the personas: the bot difficulty at the table and whether a
 * human won. The winner comes from the `match_finished` event of this commit; a match that ended
 * without one (abandoned) leaves `humanWon` out. A taken-over seat is played by the server, so it
 * winning counts as a bot win; the match is labelled `takeover` when no bot was filled in.
 * Server only: telemetry never reaches a client.
 */
function botOutcomeMeta(
  after: LudoState,
  matchId: string,
  newEvents: readonly LudoEventRow[],
): { botDifficulty: string; humanWon?: boolean } {
  const seats = after.players.filter((p) => p.matchId === matchId);
  // Matchmaking bot fills carry a `bot:` subject; a taken-over human keeps its own subject.
  const filledBots = seats.filter(
    (p) => p.isBot && p.subject?.startsWith(LUDO_BOT_SUBJECT_PREFIX) === true,
  );
  const botDifficulty =
    filledBots.find((p) => p.botDifficulty !== null)?.botDifficulty ?? TAKEOVER_DIFFICULTY;
  const finished = newEvents.find((e) => e.matchId === matchId && e.eventType === "match_finished");
  const winnerOrder = (finished?.payload as { winner_order?: unknown } | null)?.winner_order;
  const winnerSeat = Array.isArray(winnerOrder) ? winnerOrder[0] : undefined;
  if (typeof winnerSeat !== "number") return { botDifficulty };
  const winner = seats.find((p) => p.seat === winnerSeat);
  return winner ? { botDifficulty, humanWon: !winner.isBot } : { botDifficulty };
}

function deriveTelemetry(
  environment: LudoEnvironment,
  before: LudoState,
  after: LudoState,
  nowMs: number,
): MatchTelemetryEvent[] {
  const events: MatchTelemetryEvent[] = [];
  const base = { gameId: LUDO_GAME_ID, subjectKind: "human" as const };

  const ticketsBefore = index(before.matchmakingTickets, (t) => t.ticketId);
  for (const row of after.matchmakingTickets) {
    const prior = ticketsBefore.get(row.ticketId)?.row;
    const meta = { environment, coinTier: row.coinTier };
    const waitedMs = Math.max(0, nowMs - Date.parse(row.createdAt));
    if (!prior) {
      if (row.status === "searching") {
        events.push({ ...base, event: "ticket_created", ticketId: row.ticketId, meta });
      }
      continue;
    }
    if (prior.status !== "searching" || row.status === "searching") continue;
    const common = { ...base, ticketId: row.ticketId, valueMs: waitedMs };
    if (row.status === "cancelled") events.push({ ...common, event: "ticket_cancelled", meta });
    else if (row.status === "expired") events.push({ ...common, event: "ticket_expired", meta });
    else if (row.status === "matched") {
      events.push({
        ...common,
        event: "matched",
        ...(row.matchedMatchId ? { matchId: row.matchedMatchId } : {}),
        meta,
      });
    }
  }

  const matchesBefore = index(before.matches, (m) => m.matchId);
  const addedEvents = new Set(before.events.map((e) => `${e.matchId}\u0000${e.sequence}`));
  const newEvents = after.events.filter((e) => !addedEvents.has(`${e.matchId}\u0000${e.sequence}`));
  for (const row of after.matches) {
    const prior = matchesBefore.get(row.matchId)?.row;
    const matchId = row.matchId;
    const botSeats = after.players.filter((p) => p.matchId === matchId && p.isBot).length;
    const meta = { environment, origin: row.matchOrigin, seats: row.seatCount, botSeats };
    if (row.status === "active" && prior?.status !== "active") {
      events.push({ ...base, event: "match_started", matchId, meta });
    }
    const ended = row.status === "finished" || row.status === "abandoned";
    if (ended && prior?.status !== row.status) {
      const forfeit = newEvents.some(
        (e) => e.matchId === matchId && e.eventType === "seat_forfeited",
      );
      events.push({
        ...base,
        event: "match_ended",
        matchId,
        reason: row.status === "abandoned" ? "abandoned" : forfeit ? "forfeit" : "completed",
        valueMs: Math.max(0, Date.parse(row.updatedAt) - Date.parse(row.createdAt)),
        meta: botSeats > 0 ? { ...meta, ...botOutcomeMeta(after, matchId, newEvents) } : meta,
      });
    }
  }

  for (const event of newEvents) {
    if (event.eventType !== "turn_timed_out") continue;
    const seat = (event.payload as { seat?: unknown } | null)?.seat;
    events.push({
      ...base,
      event: "turn_timeout",
      matchId: event.matchId,
      meta: { environment, ...(typeof seat === "number" ? { seat } : {}) },
    });
  }

  const playersBefore = index(before.players, (p) => `${p.matchId}\u0000${p.seat}`);
  for (const player of after.players) {
    const prior = playersBefore.get(`${player.matchId}\u0000${player.seat}`)?.row;
    // A human seat the server now plays after repeated missed turns. (A server bot joining a
    // seat is `bot_filled`, which the matchmaking sweep queues with the wait it measured.)
    if (
      prior &&
      !prior.isBot &&
      player.isBot &&
      !player.subject?.startsWith(LUDO_BOT_SUBJECT_PREFIX)
    ) {
      events.push({
        ...base,
        event: "afk_takeover",
        // The server now plays the seat: bot actions never count as human activity.
        subjectKind: "bot",
        matchId: player.matchId,
        meta: { environment, seat: player.seat },
      });
    }
  }
  return events;
}

/** The side effects of an operation that turned `before` into `after`, queued ones included. */
export function deriveSideEffects(
  environment: LudoEnvironment,
  before: LudoState,
  after: LudoState,
  nowMs: number = Date.now(),
): LudoOutbox {
  const queued = after.outbox ?? { deadlines: [], telemetry: [] };
  return {
    deadlines: [...deriveDeadlines(environment, before, after), ...queued.deadlines],
    telemetry: [...deriveTelemetry(environment, before, after, nowMs), ...queued.telemetry],
  };
}
