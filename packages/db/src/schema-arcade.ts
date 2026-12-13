import { sql } from "drizzle-orm";
import {
  bigint,
  check,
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
// Arcade online (docs-internal/architecture/arcade-online.md): one generic backend for the five
// merge games (tide-tiles, hex-hive, drop-fuse, merge-trails, element-forge). Every table is keyed
// by (uid, game_id); `uid` is the Firebase uid carried by the API JWT.
// ---------------------------------------------------------------------------

export const arcadePlayers = pgTable(
  "arcade_players",
  {
    uid: text("uid").notNull(),
    gameId: text("game_id").notNull(),
    /** Shown on the leaderboard; null until the player picks one. */
    displayName: text("display_name"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.uid, table.gameId] })],
);

export const arcadeSaves = pgTable(
  "arcade_saves",
  {
    uid: text("uid").notNull(),
    gameId: text("game_id").notNull(),
    /** Rises by one on every accepted write; the client sends the revision it last saw. */
    revision: integer("revision").notNull(),
    /** The core's `saveVersion` of the stored payload. */
    saveVersion: integer("save_version").notNull(),
    /** Opaque to the database; the game core's `validateSave` is its only judge. */
    payload: jsonb("payload").notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.uid, table.gameId] }),
    check("arcade_saves_revision_check", sql`"revision" >= 1`),
  ],
);

export const arcadeDailyResults = pgTable(
  "arcade_daily_results",
  {
    uid: text("uid").notNull(),
    gameId: text("game_id").notNull(),
    /** UTC calendar date `YYYY-MM-DD` of the daily board. */
    date: text("date").notNull(),
    /** The server-derived seed the moves were replayed against. */
    seed: bigint("seed", { mode: "number" }).notNull(),
    /** The core's `encodeMoves` string, kept so a result can be replayed again. */
    moves: text("moves").notNull(),
    /** Taken from the server replay, never from the client. */
    score: integer("score").notNull(),
    best: integer("best").notNull().default(0),
    movesCount: integer("moves_count").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("arcade_daily_results_player_day_idx").on(table.uid, table.gameId, table.date),
    index("arcade_daily_results_board_idx").on(table.gameId, table.date, table.score.desc()),
    check("arcade_daily_results_score_check", sql`"score" >= 0 AND "moves_count" >= 1`),
  ],
);
