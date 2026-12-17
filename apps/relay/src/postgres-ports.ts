import type { DeadlineKind } from "@repo/match-core";
import type postgres from "postgres";
import type { HeartbeatPayload, HeartbeatSink } from "./heartbeat";
import type {
  DeadlineKeyParts,
  DeadlineListener,
  DeadlineRow,
  DeadlineSource,
  LeaderLock,
} from "./scheduler-ports";

/// Postgres adapters for the scheduler ports. They need a DIRECT connection: a transaction-mode
/// pooler (pgbouncer, Neon's pooled endpoint) drops LISTEN and session advisory locks.
///
/// `match_deadlines.due_at` is a `timestamp` without time zone that the API writes as UTC, so it
/// is read and compared as UTC whatever the session time zone is.

type Sql = postgres.Sql;

/** Advisory lock key (two int4s: "ma" "tc"). Positive, so `pg_locks` shows them unsigned and unchanged. */
const LOCK_KEY_1 = 0x6d61;
const LOCK_KEY_2 = 0x7463;
const NOTIFY_CHANNEL = "match_deadline";
/** Keys per `findMany` statement (3 parameters each, far below the protocol's 65535). */
const FIND_MANY_CHUNK = 500;

interface DeadlineDbRow {
  game_id: string;
  kind: string;
  subject_id: string;
  due_ms: string | number;
  version: number;
}

const COLUMNS = `game_id, kind, subject_id,
  (extract(epoch from due_at) * 1000)::bigint as due_ms, version`;

function toRow(row: DeadlineDbRow): DeadlineRow {
  return {
    gameId: row.game_id,
    kind: row.kind as DeadlineKind,
    subjectId: row.subject_id,
    dueAtMs: Number(row.due_ms),
    version: row.version,
  };
}

export class PostgresDeadlineSource implements DeadlineSource {
  constructor(private readonly sql: Sql) {}

  async loadDue(untilMs: number, limit: number): Promise<DeadlineRow[]> {
    const rows = await this.sql.unsafe<DeadlineDbRow[]>(
      `select ${COLUMNS} from match_deadlines
       where due_at <= (to_timestamp($1::float8 / 1000) at time zone 'utc')
       order by due_at asc limit $2`,
      [untilMs, limit],
    );
    return rows.map(toRow);
  }

  async find(key: DeadlineKeyParts): Promise<DeadlineRow | null> {
    const rows = await this.sql.unsafe<DeadlineDbRow[]>(
      `select ${COLUMNS} from match_deadlines
       where game_id = $1 and kind = $2 and subject_id = $3`,
      [key.gameId, key.kind, key.subjectId],
    );
    const [row] = rows;
    return row ? toRow(row) : null;
  }

  async findMany(keys: readonly DeadlineKeyParts[]): Promise<DeadlineRow[]> {
    const found: DeadlineRow[] = [];
    for (let start = 0; start < keys.length; start += FIND_MANY_CHUNK) {
      const chunk = keys.slice(start, start + FIND_MANY_CHUNK);
      const tuples = chunk.map(
        (_, i) => `($${i * 3 + 1}::text, $${i * 3 + 2}::text, $${i * 3 + 3}::text)`,
      );
      const rows = await this.sql.unsafe<DeadlineDbRow[]>(
        `select ${COLUMNS} from match_deadlines
         where (game_id, kind, subject_id) in (${tuples.join(", ")})`,
        chunk.flatMap((key) => [key.gameId, key.kind, key.subjectId]),
      );
      for (const row of rows) found.push(toRow(row));
    }
    return found;
  }
}

/** Session-level advisory lock on a reserved connection. Held until released or the session drops. */
export class PostgresLeaderLock implements LeaderLock {
  private held: postgres.ReservedSql | null = null;

  constructor(private readonly sql: Sql) {}

  async tryAcquire(): Promise<boolean> {
    if (this.held) return this.verify();
    const reserved = await this.sql.reserve();
    try {
      const [row] = await reserved<{ locked: boolean }[]>`
        select pg_try_advisory_lock(${LOCK_KEY_1}::int, ${LOCK_KEY_2}::int) as locked`;
      if (!row?.locked) {
        reserved.release();
        return false;
      }
    } catch (error) {
      reserved.release();
      throw error;
    }
    this.held = reserved;
    return true;
  }

  /** Looks the lock up in `pg_locks` for this very session; a dropped session throws or finds nothing. */
  async verify(): Promise<boolean> {
    const held = this.held;
    if (!held) return false;
    try {
      const [row] = await held<{ held: boolean }[]>`
        select exists (
          select 1 from pg_locks
          where locktype = 'advisory' and pid = pg_backend_pid() and granted
            and classid = ${LOCK_KEY_1}::oid and objid = ${LOCK_KEY_2}::oid and objsubid = 2
        ) as held`;
      if (row?.held) return true;
    } catch {
      // The session is gone; fall through to drop it.
    }
    this.drop();
    return false;
  }

  async release(): Promise<void> {
    const held = this.held;
    if (!held) return;
    this.held = null;
    try {
      await held`select pg_advisory_unlock(${LOCK_KEY_1}::int, ${LOCK_KEY_2}::int)`;
    } finally {
      held.release();
    }
  }

  private drop(): void {
    const held = this.held;
    this.held = null;
    try {
      held?.release();
    } catch {
      // Nothing left to release.
    }
  }
}

export class PostgresDeadlineListener implements DeadlineListener {
  constructor(private readonly sql: Sql) {}

  async start(
    onNotify: (payload: string) => void,
    onReady: () => void,
  ): Promise<() => Promise<void>> {
    const subscription = await this.sql.listen(NOTIFY_CHANNEL, onNotify, onReady);
    return () => subscription.unlisten();
  }
}

/** Upserts the instance row. The role needs SELECT, INSERT and UPDATE on `relay_heartbeats` (the conflict target needs SELECT). */
export class PostgresHeartbeatSink implements HeartbeatSink {
  constructor(private readonly sql: Sql) {}

  async write(instanceId: string, payload: HeartbeatPayload, isLeader: boolean): Promise<void> {
    // Bound as text then cast: postgres.js would JSON-encode a string bound straight to a jsonb
    // parameter a second time, storing a JSON string instead of an object.
    await this.sql.unsafe(
      `insert into relay_heartbeats (instance_id, payload, is_leader, updated_at)
       values ($1, $2::text::jsonb, $3, timezone('utc', now()))
       on conflict (instance_id) do update
       set payload = excluded.payload, is_leader = excluded.is_leader, updated_at = excluded.updated_at`,
      [instanceId, JSON.stringify(payload), isLeader],
    );
  }
}
