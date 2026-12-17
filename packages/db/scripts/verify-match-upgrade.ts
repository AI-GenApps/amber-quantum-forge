import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

/**
 * Checks the upgrade path of migration 0018 (shared match service): a database that is at 0017 and
 * holds duplicate searching Ludo tickets must migrate to 0018, keep only each player's newest
 * searching ticket, gain the partial unique index and the NOTIFY trigger, and reject a new
 * duplicate. The fresh-database path is covered by every `db:migrate` run in CI.
 *
 * Run with `DATABASE_URL` pointing at a throwaway server (the script creates and drops its own
 * scratch database there, and never touches the database named in the URL):
 *   bun run --cwd packages/db db:verify-match-upgrade
 */

const MIGRATIONS = resolve(__dirname, "../migrations");
const LAST_BEFORE = 17;

const adminUrl = process.env.DATABASE_URL;
if (!adminUrl) throw new Error("DATABASE_URL environment variable is not set");
const scratchName = `match_upgrade_${Date.now().toString(36)}`;
const scratchUrl = new URL(adminUrl);
scratchUrl.pathname = `/${scratchName}`;

/** Copy of the migrations folder whose journal stops at 0017. */
function migrationsUpTo0017(): string {
  const dir = mkdtempSync(join(tmpdir(), "migrations-0017-"));
  mkdirSync(join(dir, "meta"));
  const journal = JSON.parse(readFileSync(join(MIGRATIONS, "meta", "_journal.json"), "utf8")) as {
    entries: Array<{ idx: number; tag: string }>;
  };
  const kept = journal.entries.filter((entry) => entry.idx <= LAST_BEFORE);
  assert.equal(kept.length, LAST_BEFORE + 1, "journal must hold entries 0000 to 0017");
  for (const entry of kept)
    cpSync(join(MIGRATIONS, `${entry.tag}.sql`), join(dir, `${entry.tag}.sql`));
  writeFileSync(
    join(dir, "meta", "_journal.json"),
    JSON.stringify({ ...journal, entries: kept }, null, 2),
  );
  return dir;
}

const ticket = (
  id: string,
  subject: string,
  mode: string,
  seats: number,
  status: string,
  age: number,
) =>
  `('ludo', 'debug', '${id}', '${subject}', '${mode}', ${seats}, '${status}', now() - interval '${age} seconds', now() + interval '1 hour')`;

async function main(): Promise<void> {
  const admin = postgres(adminUrl as string, { max: 1 });
  await admin.unsafe(`CREATE DATABASE "${scratchName}"`);
  const partial = migrationsUpTo0017();
  const client = postgres(scratchUrl.toString(), { max: 1 });
  try {
    await migrate(drizzle(client), { migrationsFolder: partial });
    // At 0017 nothing prevents a player from holding several searching tickets.
    await client.unsafe(`
      INSERT INTO ludo_matchmaking_tickets
        (app_id, environment, ticket_id, subject, mode, seat_target, status, created_at, expires_at)
      VALUES
        ${[
          ticket("old", "u1", "classic", 2, "searching", 30),
          ticket("mid", "u1", "classic", 4, "searching", 20),
          ticket("new", "u1", "classic", 2, "searching", 10),
          ticket("solo", "u2", "classic", 2, "searching", 5),
          ticket("done", "u1", "classic", 2, "matched", 50),
        ].join(",\n        ")}`);

    await migrate(drizzle(client), { migrationsFolder: MIGRATIONS });

    const rows = await client`SELECT ticket_id, status FROM ludo_matchmaking_tickets`;
    assert.deepEqual(
      Object.fromEntries(rows.map((row) => [row.ticket_id, row.status])),
      { old: "cancelled", mid: "cancelled", new: "searching", solo: "searching", done: "matched" },
      "dedupe keeps each player's newest searching ticket and leaves other statuses alone",
    );
    await assert.rejects(
      client.unsafe(
        `INSERT INTO ludo_matchmaking_tickets
          (app_id, environment, ticket_id, subject, mode, seat_target, status, expires_at)
         VALUES ('ludo', 'debug', 'dup', 'u2', 'classic', 2, 'searching', now() + interval '1 hour')`,
      ),
      /ludo_matchmaking_tickets_searching_subject_unique/,
      "a second searching ticket for one player is rejected",
    );
    const triggers = await client`
      SELECT pg_get_triggerdef(oid) AS def FROM pg_trigger
      WHERE tgrelid = 'match_deadlines'::regclass AND tgname = 'match_deadlines_notify'`;
    // Postgres normalises the event order in pg_get_triggerdef (INSERT OR DELETE OR UPDATE), so
    // each event is asserted on its own instead of one fixed ordering.
    const triggerDef = String(triggers[0]?.def);
    for (const event of ["INSERT", "UPDATE", "DELETE"]) {
      assert.match(triggerDef, new RegExp(`\\b${event}\\b`), `trigger fires on ${event}`);
    }
    const tables = await client`
      SELECT count(*)::int AS n FROM information_schema.tables
      WHERE table_name IN ('match_sessions', 'match_tickets', 'match_deadlines', 'relay_heartbeats')`;
    assert.equal(tables[0]?.n, 4);
    console.log("migration 0018 upgrade check passed (0017 -> 0018)");
  } finally {
    await client.end();
    rmSync(partial, { recursive: true, force: true });
    await admin.unsafe(`DROP DATABASE IF EXISTS "${scratchName}" WITH (FORCE)`);
    await admin.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
