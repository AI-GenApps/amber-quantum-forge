import type { Saved } from "./saved-state";

export const schema = `CREATE TABLE saved_meta(version INTEGER PRIMARY KEY,created INTEGER,played INTEGER,failures INTEGER DEFAULT 0);
CREATE TABLE ink(seq INTEGER PRIMARY KEY,ops TEXT);
CREATE TABLE invitations(hash TEXT PRIMARY KEY);
CREATE TABLE budgets(id TEXT,operation TEXT,window INTEGER,used INTEGER,PRIMARY KEY(id,operation));
CREATE TABLE results(ordinal INTEGER PRIMARY KEY,match_id TEXT UNIQUE,game TEXT,finished_at INTEGER,
 players TEXT,winner TEXT,source TEXT,pair_key TEXT,votes TEXT,until INTEGER);
CREATE INDEX dates ON results(finished_at);
CREATE INDEX games ON results(game,ordinal);
CREATE INDEX pairs ON results(pair_key,ordinal);
CREATE INDEX pending ON results(until) WHERE until IS NOT NULL;
CREATE INDEX outstanding ON results(source,ordinal);
CREATE TABLE totals(scope TEXT,id TEXT,game TEXT,wins INTEGER,losses INTEGER,draws INTEGER,
 streak INTEGER,last_break INTEGER,PRIMARY KEY(scope,id,game))`;

export function invitation(sql: SqlStorage, hash: string) {
  return !!sql.exec("SELECT 1 FROM invitations WHERE hash=?", hash).toArray().length;
}
export function currentSchema(sql: SqlStorage, s: Saved) {
  if (s.invite && !invitation(sql, s.invite)) return false;
  const hashes = [...s.members, ...s.pending].map((m) => m.hash);
  if (
    hashes.length &&
    sql
      .exec(
        `SELECT 1 FROM invitations WHERE hash IN (${hashes.map(() => "?").join(",")}) LIMIT 1`,
        ...hashes,
      )
      .toArray().length
  )
    return false;
  const latest = sql
    .exec<{ ordinal: number; match_id: string; game: string }>(
      "SELECT ordinal,match_id,game FROM results ORDER BY ordinal DESC LIMIT 1",
    )
    .toArray()[0];
  if ((latest?.ordinal ?? 0) !== s.nextOrdinal - 1) return false;
  if (s.phase === "result" && (latest?.match_id !== s.afterMatchId || latest?.game !== s.selected))
    return false;
  return (
    !s.active ||
    !sql.exec("SELECT ordinal FROM results WHERE match_id=?", s.active.matchId).toArray().length
  );
}

export function allowMember(sql: SqlStorage, id: string, operation: string, now: number) {
  return !!sql
    .exec(
      `INSERT INTO budgets VALUES(?,?,?,1)
 ON CONFLICT(id,operation) DO UPDATE SET window=excluded.window,
 used=CASE WHEN window=excluded.window THEN used+1 ELSE 1 END
 WHERE window<>excluded.window OR used<? RETURNING used`,
      id,
      operation,
      Math.floor(now / 60000),
      id === "room" ? 60 : 12,
    )
    .toArray().length;
}
