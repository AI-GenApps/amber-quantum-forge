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
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Solitaire pack online layer (docs-internal/architecture/solitaire-online.md).
// Optional: the game is fully playable offline. Every row is keyed by the
// Firebase uid of the API access token and is removed by DELETE /account.
// ---------------------------------------------------------------------------

export const solitairePlayers = pgTable("solitaire_players", {
  uid: text("uid").primaryKey(),
  /** Shown on the daily leaderboard. */
  displayName: text("display_name").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const solitaireSaves = pgTable(
  "solitaire_saves",
  {
    uid: text("uid").primaryKey(),
    /** `SAVE_VERSION` of `@web-games/solitaire-core` the payload was validated against. */
    schemaVersion: integer("schema_version").notNull(),
    /** The validated `SolitaireSave`. */
    payload: jsonb("payload").notNull(),
    /** Optimistic concurrency counter: starts at 1 and grows by one per accepted write. */
    revision: integer("revision").notNull().default(1),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  () => [
    check("solitaire_saves_revision_check", sql`"revision" >= 1`),
    check("solitaire_saves_schema_version_check", sql`"schema_version" >= 1`),
  ],
);

export const solitaireDailyResults = pgTable(
  "solitaire_daily_results",
  {
    uid: text("uid").notNull(),
    /** UTC calendar day of the daily deal, `YYYY-MM-DD`. */
    date: text("date").notNull(),
    variant: text("variant").notNull(),
    /** The certified seed the server derived for (date, variant); never taken from the client. */
    seed: bigint("seed", { mode: "number" }).notNull(),
    /** Moves of the replayed winning line. */
    moves: integer("moves").notNull(),
    timeMs: integer("time_ms").notNull(),
    /** Score computed by the server replay. */
    score: integer("score").notNull(),
    /** The compact move encoding (3 characters per move) that was replayed to a win. */
    moveList: text("move_list").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    primaryKey({
      name: "solitaire_daily_results_pkey",
      columns: [table.uid, table.date, table.variant],
    }),
    check("solitaire_daily_results_moves_check", sql`"moves" >= 1`),
    check("solitaire_daily_results_time_check", sql`"time_ms" >= 0`),
    // Leaderboard order: fewest moves, then fastest, then earliest.
    index("solitaire_daily_results_board_idx").on(
      table.date,
      table.variant,
      table.moves,
      table.timeMs,
      table.createdAt,
    ),
  ],
);
