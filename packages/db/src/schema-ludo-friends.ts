import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

function scope() {
  return {
    appId: text("app_id").notNull(),
    environment: text("environment").notNull(),
    id: uuid("table_id").notNull(),
  };
}
export const ludoFriendTables = pgTable(
  "ludo_friend_tables",
  {
    ...scope(),
    owner: text("owner_subject").notNull(),
    mode: text("mode").$type<"classic" | "quick">().notNull(),
    code: text("code").notNull(),
    expiresAt: timestamp("expires_at", { mode: "string", withTimezone: true }).notNull(),
    round: integer("round").notNull(),
    matchId: text("current_match_id"),
    games: integer("games_played").notNull(),
    revision: integer("revision").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.appId, t.environment, t.id] }),
    uniqueIndex("ludo_friend_code").on(t.appId, t.environment, t.code),
  ],
);
export const ludoFriendMembers = pgTable(
  "ludo_friend_members",
  {
    ...scope(),
    subject: text("subject").notNull(),
    key: uuid("member_id").notNull(),
    status: text("status").$type<"pending" | "approved">().notNull(),
    name: text("profile_name").notNull(),
    readyRound: integer("ready_round"),
    wins: integer("wins").notNull(),
    lastSeen: timestamp("last_seen", { mode: "string", withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.appId, t.environment, t.id, t.subject] }),
    foreignKey({
      name: "ludo_friend_members_table_fk",
      columns: [t.appId, t.environment, t.id],
      foreignColumns: [ludoFriendTables.appId, ludoFriendTables.environment, ludoFriendTables.id],
    }).onDelete("cascade"),
    index("ludo_friend_lookup").on(t.appId, t.environment, t.subject),
    check("ludo_friend_status", sql`status in ('pending','approved')`),
  ],
);
