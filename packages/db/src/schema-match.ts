import { sql } from "drizzle-orm";
import {
  bigserial,
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Shared match service (tasks/epics/33-shared-match-service/architecture.md). The deadline,
// telemetry, heartbeat and nonce tables serve every game (Ludo and Chess keep their own match
// tables and only register deadlines here). The `match_sessions` family is the generic backend
// for future online games; `packages/api/src/games/match/reference-game.ts` exercises it.
// The NOTIFY trigger on `match_deadlines` is hand-written SQL in migration 0018 (not in the
// drizzle snapshot).
// ---------------------------------------------------------------------------

/** The next moment a match, ticket or room needs attention. One live row per `(game, kind, subject)`. */
export const matchDeadlines = pgTable(
  "match_deadlines",
  {
    gameId: text("game_id").notNull(),
    /** `match`, `ticket` or `room`. */
    kind: text("kind").notNull(),
    subjectId: text("subject_id").notNull(),
    dueAt: timestamp("due_at").notNull(),
    /** Rises whenever the owning row rewrites the deadline; lets a stale timer be dropped. */
    version: integer("version").notNull().default(0),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.gameId, table.kind, table.subjectId] }),
    index("match_deadlines_due_idx").on(table.dueAt),
    check("match_deadlines_kind_check", sql`"kind" IN ('match', 'ticket', 'room')`),
    check("match_deadlines_version_check", sql`"version" >= 0`),
  ],
);

/** Append-only operational events (queue waits, bot fills, forfeits, scheduler lag). Pruned after 90 days. */
export const matchTelemetry = pgTable(
  "match_telemetry",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    gameId: text("game_id").notNull(),
    event: text("event").notNull(),
    matchId: text("match_id"),
    ticketId: text("ticket_id"),
    /** `human` or `bot`: who the event is about. Never exposed to clients. */
    subjectKind: text("subject_kind").notNull(),
    valueMs: integer("value_ms"),
    reason: text("reason"),
    meta: jsonb("meta"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("match_telemetry_game_created_idx").on(table.gameId, table.createdAt),
    index("match_telemetry_event_created_idx").on(table.event, table.createdAt),
    check("match_telemetry_subject_kind_check", sql`"subject_kind" IN ('human', 'bot')`),
  ],
);

/** One row per relay instance, upserted every 15 s by the relay. */
export const relayHeartbeats = pgTable("relay_heartbeats", {
  instanceId: text("instance_id").primaryKey(),
  payload: jsonb("payload").notNull(),
  isLeader: boolean("is_leader").notNull().default(false),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

/**
 * Replay protection for signed server-to-server requests. The advance endpoint runs on many
 * serverless instances, so nonces live in the database; `expires_at` is pruned by cron.
 */
export const matchRequestNonces = pgTable(
  "match_request_nonces",
  {
    nonce: text("nonce").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
  },
  (table) => [index("match_request_nonces_expiry_idx").on(table.expiresAt)],
);

export const matchSessions = pgTable(
  "match_sessions",
  {
    gameId: text("game_id").notNull(),
    matchId: text("match_id").notNull(),
    queueKey: text("queue_key").notNull(),
    status: text("status").notNull().default("active"),
    rated: boolean("rated").notNull().default(false),
    staked: boolean("staked").notNull().default(false),
    /** The queue permitted bots (free, unrated play only). */
    allowBots: boolean("allow_bots").notNull().default(false),
    /** Seat whose turn it is; null once the match ended. */
    turnSeat: integer("turn_seat"),
    /** Rises by one per applied state change; guards concurrent writers. */
    version: integer("version").notNull().default(0),
    /** Game specific state, opaque to the platform. */
    state: jsonb("state").notNull(),
    winnerSeat: integer("winner_seat"),
    endReason: text("end_reason"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
    endedAt: timestamp("ended_at"),
  },
  (table) => [
    primaryKey({ columns: [table.gameId, table.matchId] }),
    index("match_sessions_status_idx").on(table.gameId, table.status, table.updatedAt),
    check("match_sessions_status_check", sql`"status" IN ('active', 'finished', 'aborted')`),
    check(
      "match_sessions_end_reason_check",
      sql`"end_reason" IS NULL OR "end_reason" IN ('completed', 'forfeit', 'abandoned', 'timeout', 'aborted')`,
    ),
    check("match_sessions_version_check", sql`"version" >= 0`),
  ],
);

export const matchSeats = pgTable(
  "match_seats",
  {
    gameId: text("game_id").notNull(),
    matchId: text("match_id").notNull(),
    seat: integer("seat").notNull(),
    /** Firebase uid of the human; null for a bot seat. Never sent to clients. */
    subject: text("subject"),
    /** Server only. Clients never see this flag (bot-policy.md). */
    isBot: boolean("is_bot").notNull().default(false),
    /** Persona generated when the bot was seated. Persisted, never recomputed from the seed. */
    persona: jsonb("persona"),
    /** Opaque per-match id clients see instead of a uid. */
    publicId: text("public_id").notNull(),
    /** Consecutive turn deadlines this seat missed. */
    missedTurns: integer("missed_turns").notNull().default(0),
    /** True once a bot took over a human's seat after missed turns. */
    botTakeover: boolean("bot_takeover").notNull().default(false),
  },
  (table) => [
    primaryKey({ columns: [table.gameId, table.matchId, table.seat] }),
    index("match_seats_subject_idx").on(table.gameId, table.subject),
    foreignKey({
      columns: [table.gameId, table.matchId],
      foreignColumns: [matchSessions.gameId, matchSessions.matchId],
      name: "match_seats_session_fk",
    }).onDelete("cascade"),
    check("match_seats_seat_check", sql`"seat" >= 0`),
    check(
      "match_seats_subject_check",
      sql`("is_bot" AND "subject" IS NULL) OR (NOT "is_bot" AND "subject" IS NOT NULL)`,
    ),
  ],
);

export const matchEvents = pgTable(
  "match_events",
  {
    gameId: text("game_id").notNull(),
    matchId: text("match_id").notNull(),
    seq: integer("seq").notNull(),
    type: text("type").notNull(),
    /** Seat that caused the event; null for system events (timeouts). */
    seat: integer("seat"),
    payload: jsonb("payload").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.gameId, table.matchId, table.seq] }),
    foreignKey({
      columns: [table.gameId, table.matchId],
      foreignColumns: [matchSessions.gameId, matchSessions.matchId],
      name: "match_events_session_fk",
    }).onDelete("cascade"),
  ],
);

/** Idempotency ledger: one row per client command id, holding the response it got. */
export const matchCommands = pgTable(
  "match_commands",
  {
    gameId: text("game_id").notNull(),
    matchId: text("match_id").notNull(),
    subject: text("subject").notNull(),
    commandId: text("command_id").notNull(),
    response: jsonb("response"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.gameId, table.matchId, table.subject, table.commandId] }),
    foreignKey({
      columns: [table.gameId, table.matchId],
      foreignColumns: [matchSessions.gameId, matchSessions.matchId],
      name: "match_commands_session_fk",
    }).onDelete("cascade"),
  ],
);

export const matchTickets = pgTable(
  "match_tickets",
  {
    id: text("id").primaryKey(),
    gameId: text("game_id").notNull(),
    subject: text("subject").notNull(),
    queueKey: text("queue_key").notNull(),
    rating: integer("rating").notNull().default(0),
    allowBots: boolean("allow_bots").notNull().default(false),
    rated: boolean("rated").notNull().default(false),
    staked: boolean("staked").notNull().default(false),
    status: text("status").notNull().default("searching"),
    matchId: text("match_id"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    expiresAt: timestamp("expires_at").notNull(),
  },
  (table) => [
    // One searching ticket per player per game: a second create is rejected at the database.
    uniqueIndex("match_tickets_searching_subject_unique")
      .on(table.gameId, table.subject)
      .where(sql`"status" = 'searching'`),
    index("match_tickets_queue_idx").on(
      table.gameId,
      table.queueKey,
      table.status,
      table.createdAt,
    ),
    check(
      "match_tickets_status_check",
      sql`"status" IN ('searching', 'matched', 'cancelled', 'expired')`,
    ),
  ],
);

export const matchRooms = pgTable(
  "match_rooms",
  {
    gameId: text("game_id").notNull(),
    code: text("code").notNull(),
    hostSubject: text("host_subject").notNull(),
    status: text("status").notNull().default("open"),
    matchId: text("match_id"),
    /** Game specific room settings. */
    config: jsonb("config").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.gameId, table.code] }),
    index("match_rooms_expiry_idx").on(table.status, table.expiresAt),
    check("match_rooms_status_check", sql`"status" IN ('open', 'matched', 'cancelled', 'expired')`),
  ],
);
