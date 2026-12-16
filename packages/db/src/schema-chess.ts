import { sql } from "drizzle-orm";
import {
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
// Chess online (docs-internal/architecture/chess-online.md). Postgres is the
// source of truth: every state change of a match appends a `chess_match_events`
// row inside the same transaction that updates `chess_matches`.
// ---------------------------------------------------------------------------

export const chessPlayers = pgTable(
  "chess_players",
  {
    uid: text("uid").primaryKey(),
    nickname: text("nickname").notNull(),
    rating: integer("rating").notNull().default(1200),
    /** Rated games finished; drives the Elo K-factor (K=32 below 30 games, else 20). */
    games: integer("games").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    check("chess_players_rating_check", sql`"rating" >= 100`),
    check("chess_players_games_check", sql`"games" >= 0`),
    index("chess_players_rating_idx").on(table.rating),
    // Usernames are unique case-insensitively among live players; anonymised (deleted) ones all
    // share "Deleted player" and are excluded.
    uniqueIndex("chess_players_nickname_live_idx")
      .on(sql`lower(${table.nickname})`)
      .where(sql`${table.uid} NOT LIKE 'deleted:%'`),
  ],
);

export const chessMatches = pgTable(
  "chess_matches",
  {
    id: text("id").primaryKey(),
    whiteUid: text("white_uid").notNull(),
    blackUid: text("black_uid").notNull(),
    /** Initial clock in seconds; 0 means untimed. */
    baseSeconds: integer("base_seconds").notNull(),
    incrementSeconds: integer("increment_seconds").notNull(),
    status: text("status").notNull().default("active"),
    /** `1-0`, `0-1` or `1/2-1/2`; null while active and for aborted matches. */
    result: text("result"),
    reason: text("reason"),
    fen: text("fen").notNull(),
    /** Space separated coordinate moves (`e2e4 e7e5 ...`), the replay source for the rules engine. */
    movesUci: text("moves_uci").notNull().default(""),
    pgn: text("pgn").notNull().default(""),
    whiteMs: integer("white_ms").notNull(),
    blackMs: integer("black_ms").notNull(),
    /** Instant the side to move was put on the clock; the clock only runs once both sides have moved. */
    turnStartedAt: timestamp("turn_started_at").notNull(),
    /** When the side to move runs out of time (or the first-move window closes); null when no deadline applies. */
    deadlineAt: timestamp("deadline_at"),
    /** Sequence number of the latest `chess_match_events` row. */
    seq: integer("seq").notNull().default(0),
    rated: boolean("rated").notNull().default(true),
    origin: text("origin").notNull(),
    drawOfferBy: text("draw_offer_by"),
    rematchOfferBy: text("rematch_offer_by"),
    rematchMatchId: text("rematch_match_id"),
    /**
     * Epic 33: the colour a server bot plays (`white` or `black`), null for a match of two
     * people. Server only: never sent to a client. A bot's uid in `white_uid` / `black_uid` is
     * an opaque hash with no `chess_players` row, and the match is always unrated.
     */
    botColor: text("bot_color"),
    /** The bot's persona (`{ name, avatarId, rating }`), shown like any other player. */
    botPersona: jsonb("bot_persona"),
    whiteRatingBefore: integer("white_rating_before").notNull(),
    blackRatingBefore: integer("black_rating_before").notNull(),
    whiteRatingAfter: integer("white_rating_after"),
    blackRatingAfter: integer("black_rating_after"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("chess_matches_white_idx").on(table.whiteUid, table.status),
    index("chess_matches_black_idx").on(table.blackUid, table.status),
    index("chess_matches_deadline_idx").on(table.status, table.deadlineAt),
    check("chess_matches_status_check", sql`"status" IN ('active', 'finished', 'aborted')`),
    check("chess_matches_origin_check", sql`"origin" IN ('quickmatch', 'room', 'rematch')`),
    check(
      "chess_matches_bot_color_check",
      sql`"bot_color" IS NULL OR "bot_color" IN ('white', 'black')`,
    ),
    // A bot seat always has its persona (and a persona only a bot seat): the server never has to
    // invent a player row for a seat without one.
    check("chess_matches_bot_persona_check", sql`("bot_color" IS NULL) = ("bot_persona" IS NULL)`),
    check(
      "chess_matches_result_check",
      sql`"result" IS NULL OR "result" IN ('1-0', '0-1', '1/2-1/2')`,
    ),
    check(
      "chess_matches_time_control_check",
      sql`"base_seconds" >= 0 AND "increment_seconds" >= 0 AND ("base_seconds" > 0 OR "increment_seconds" = 0)`,
    ),
  ],
);

export const chessMatchEvents = pgTable(
  "chess_match_events",
  {
    matchId: text("match_id").notNull(),
    seq: integer("seq").notNull(),
    type: text("type").notNull(),
    actorUid: text("actor_uid"),
    /** Client supplied idempotency id, set on `move` events only. */
    clientId: text("client_id"),
    payload: jsonb("payload").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.matchId, table.seq] }),
    uniqueIndex("chess_match_events_client_id_unique").on(table.matchId, table.clientId),
    foreignKey({
      columns: [table.matchId],
      foreignColumns: [chessMatches.id],
      name: "chess_match_events_match_fk",
    }).onDelete("cascade"),
  ],
);

export const chessRooms = pgTable(
  "chess_rooms",
  {
    code: text("code").primaryKey(),
    hostUid: text("host_uid").notNull(),
    guestUid: text("guest_uid"),
    baseSeconds: integer("base_seconds").notNull(),
    incrementSeconds: integer("increment_seconds").notNull(),
    rated: boolean("rated").notNull().default(false),
    /** `white`, `black` or `random`: the colour the host asked for. */
    hostColor: text("host_color").notNull().default("random"),
    status: text("status").notNull().default("open"),
    matchId: text("match_id"),
    expiresAt: timestamp("expires_at").notNull(),
    /** Client supplied key that makes a retried create return this room (epic 33). */
    idempotencyKey: text("idempotency_key"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("chess_rooms_host_idx").on(table.hostUid, table.status),
    uniqueIndex("chess_rooms_idempotency_idx")
      .on(table.hostUid, table.idempotencyKey)
      .where(sql`${table.idempotencyKey} IS NOT NULL`),
    index("chess_rooms_expiry_idx").on(table.status, table.expiresAt),
    check("chess_rooms_status_check", sql`"status" IN ('open', 'matched', 'cancelled', 'expired')`),
    check("chess_rooms_host_color_check", sql`"host_color" IN ('white', 'black', 'random')`),
  ],
);

export const chessMatchmakingTickets = pgTable(
  "chess_matchmaking_tickets",
  {
    id: text("id").primaryKey(),
    uid: text("uid").notNull(),
    baseSeconds: integer("base_seconds").notNull(),
    incrementSeconds: integer("increment_seconds").notNull(),
    rated: boolean("rated").notNull().default(true),
    rating: integer("rating").notNull(),
    status: text("status").notNull().default("waiting"),
    matchId: text("match_id"),
    /** Client supplied key that makes a retried create return this ticket (epic 33). */
    idempotencyKey: text("idempotency_key"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("chess_matchmaking_tickets_idempotency_idx")
      .on(table.uid, table.idempotencyKey)
      .where(sql`${table.idempotencyKey} IS NOT NULL`),
    index("chess_matchmaking_tickets_queue_idx").on(
      table.status,
      table.baseSeconds,
      table.incrementSeconds,
      table.rated,
      table.createdAt,
    ),
    index("chess_matchmaking_tickets_uid_idx").on(table.uid, table.status),
    check(
      "chess_matchmaking_tickets_status_check",
      sql`"status" IN ('waiting', 'matched', 'cancelled', 'expired')`,
    ),
  ],
);

// ---------------------------------------------------------------------------
// Memory training: one scored attempt per player per day of the Daily challenge
// (docs-internal/architecture/chess-online.md, "Daily memory challenge"). `accuracy` is always
// computed by the server from `placement`; the rows are deleted with the account.
// ---------------------------------------------------------------------------

export const chessTrainingDaily = pgTable(
  "chess_training_daily",
  {
    uid: text("uid").notNull(),
    /** The challenge day, `YYYY-MM-DD`. */
    date: text("date").notNull(),
    /** chess-core `GENERATOR_VERSION` the position was generated with. */
    generatorVersion: integer("generator_version").notNull(),
    /** 0-100, from chess-core `scoreDaily(date, placement)`. */
    accuracy: integer("accuracy").notNull(),
    /** Time the player took, clamped to 1 s .. 30 min. */
    durationMs: integer("duration_ms").notNull(),
    /** The submitted piece-placement FEN field. */
    placement: text("placement").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.uid, table.date] }),
    index("chess_training_daily_rank_idx").on(
      table.date,
      sql`${table.accuracy} DESC`,
      table.durationMs,
    ),
    check("chess_training_daily_accuracy_check", sql`"accuracy" BETWEEN 0 AND 100`),
  ],
);
