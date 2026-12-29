import type { Choice } from "@repo/duo-protocol/party";
import type {
  LobbyData,
  Receipt,
  Result,
  SavedCommand,
  Totals,
} from "@repo/duo-protocol/saved-party";
import { gameScores, pairKey as pair } from "./game-scores";
import { reset } from "./party-state";
import { currentSchema, schema } from "./saved-sql";
import { type Active, day, played, type Saved } from "./saved-state";

type Row = {
  ordinal: number;
  match_id: string;
  game: Choice;
  finished_at: number;
  players: string;
  winner: string | null;
  source: Result["source"];
  votes: string | null;
  until: number | null;
};
type History = Extract<SavedCommand, { type: "history" }>;

const ids = (s: Saved) => s.members.map((m) => m.id);
function result(r: Row): Result {
  return {
    matchId: r.match_id,
    status: receipt(r).status,
    ordinal: r.ordinal,
    game: r.game,
    finishedAt: r.finished_at,
    playerIds: JSON.parse(r.players),
    winnerId: r.winner,
    source: r.source,
  };
}
function receipt(r: Row): Receipt {
  const status =
    r.source === "unconfirmed"
      ? r.until
        ? "pending"
        : "unconfirmed"
      : r.source === "disputed"
        ? "disputed"
        : "saved";
  return { type: "receipt", matchId: r.match_id, status, ordinal: r.ordinal };
}
export class Results {
  constructor(private sql: SqlStorage) {}
  init(s: Saved) {
    this.sql.exec(schema);
    this.sql.exec(
      "INSERT INTO saved_meta(version,created,played) VALUES(2,?,?)",
      s.createdAt,
      s.lastPlayedAt,
    );
    this.sql.exec("INSERT INTO invitations VALUES(?)", s.invite);
  }
  supported(s: Saved) {
    return currentSchema(this.sql, s);
  }
  cleanup(now: number) {
    const expired = this.sql
      .exec<Row>("UPDATE results SET until=NULL,votes=NULL WHERE until<=? RETURNING *", now)
      .toArray();
    return expired.map(receipt);
  }
  next() {
    return (
      this.sql
        .exec<{ at: number | null }>("SELECT MIN(until) at FROM results WHERE until IS NOT NULL")
        .one().at ?? 0
    );
  }
  full() {
    return (
      this.sql.databaseSize > 512 * 1024 * 1024 ||
      this.sql.exec<{ n: number }>("SELECT COUNT(*) n FROM results WHERE until IS NOT NULL").one()
        .n >= 16
    );
  }
  outstanding(id: string) {
    return this.sql
      .exec<Row>(
        "SELECT * FROM results WHERE until IS NOT NULL OR ordinal IN (SELECT ordinal FROM results WHERE source='unconfirmed' AND until IS NULL AND EXISTS (SELECT 1 FROM json_each(players) WHERE value=?) ORDER BY ordinal DESC LIMIT 16)",
        id,
      )
      .toArray()
      .filter((r) => result(r).playerIds.includes(id))
      .map(receipt);
  }
  history(s: Saved, c: History, limit = 20, scored = false) {
    const values: (number | string | null)[] = [c.before ?? s.nextOrdinal];
    let where = "ordinal < ?";
    if (scored) where += " AND source IN ('confirmed','table')";
    if (c.scope === "pair") {
      where += " AND pair_key=?";
      values.push(pair(ids(s)));
    }
    if (c.game) {
      where += " AND game=?";
      values.push(c.game);
    }
    const results = this.sql
      .exec<Row>(
        `SELECT * FROM results WHERE ${where} ORDER BY ordinal DESC LIMIT ?`,
        ...values,
        limit + 1,
      )
      .toArray()
      .map(result);
    const more = results.length > limit;
    if (more) results.pop();
    return {
      type: "historyPage" as const,
      requestId: c.requestId,
      results,
      nextBefore: more ? (results.at(-1)?.ordinal ?? null) : null,
    };
  }
  byGame(s: Saved, c: Extract<SavedCommand, { type: "gameScores" }>) {
    return gameScores(this.sql, s, c);
  }
  standings(s: Saved): LobbyData {
    const key = pair(ids(s));
    const players = s.members.map(({ id, seat, profile }) => {
      const totals = this.sql
        .exec<Totals>(
          "SELECT wins,losses,draws,streak FROM totals WHERE scope=? AND id=? AND game='*'",
          key ?? "room",
          id,
        )
        .toArray()[0] ?? { wins: 0, losses: 0, draws: 0, streak: 0 };
      return { id, seat, profile, totals };
    });
    const [a, b] = players;
    return {
      type: "standings",
      sequence: s.sequence,
      ownerId: s.ownerId,
      hostId: s.hostId,
      lastPlayedAt: s.lastPlayedAt,
      lastGame: s.lastGame,
      expiresAt: s.expires,
      players,
      headToHead:
        key && a && b
          ? { playerIds: [a.id, b.id], wins: [a.totals.wins, b.totals.wins], draws: a.totals.draws }
          : null,
      recent: this.history(
        s,
        { type: "history", scope: key ? "pair" : "room", requestId: s.ownerId },
        5,
        true,
      ).results,
    };
  }
  private score(s: Saved, r: Row, now: number) {
    const players = result(r).playerIds;
    for (const scope of ["room", pair(players)]) {
      if (!scope) continue;
      for (const game of ["*", r.game])
        for (const id of players) {
          const won = Number(r.winner === id);
          const draw = Number(!r.winner);
          const late = !won && r.ordinal < s.nextOrdinal - 1;
          const streak = late
            ? this.sql
                .exec<{ n: number }>(
                  `SELECT COUNT(*) n FROM results WHERE ordinal>? AND winner=? AND (?='room' OR pair_key=?) AND (?='*' OR game=?)`,
                  r.ordinal,
                  id,
                  scope,
                  scope,
                  game,
                  game,
                )
                .one().n
            : won;
          this.sql.exec(
            `INSERT INTO totals VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(scope,id,game) DO UPDATE SET
wins=wins+excluded.wins,losses=losses+excluded.losses,draws=draws+excluded.draws,
streak=CASE WHEN last_break>=? THEN streak WHEN excluded.wins=1 THEN streak+1 ELSE excluded.streak END,
last_break=MAX(last_break,excluded.last_break)`,
            scope,
            id,
            game,
            won,
            1 - draw - won,
            draw,
            streak,
            won ? 0 : r.ordinal,
            r.ordinal,
          );
        }
    }
    played(s, now);
  }
  private insert(s: Saved, a: Active, now: number, winner: string | null, votes: string | null) {
    const row = this.sql
      .exec<Row>(
        `INSERT INTO results VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(match_id) DO NOTHING RETURNING *`,
        s.nextOrdinal,
        a.matchId,
        a.game,
        now,
        JSON.stringify(a.playerIds),
        winner,
        votes ? "unconfirmed" : "table",
        pair(a.playerIds),
        votes,
        votes ? now + day : null,
      )
      .toArray()[0];
    if (row) {
      s.nextOrdinal++;
      s.afterMatchId = a.matchId;
      s.active = null;
      reset(s, "result");
      if (!votes) this.score(s, row, now);
    }
    return row;
  }
  table(s: Saved, now: number) {
    const a = s.active,
      t = s.table;
    if (!a || !t || t.turn !== null) return;
    const winner = t.winner === null ? null : a.seatToId[t.winner];
    if (winner === undefined) throw Error("Invalid terminal seat");
    this.insert(s, a, now, winner, null);
  }
  report(s: Saved, id: string, c: Extract<SavedCommand, { type: "finish" }>, now: number) {
    const r = this.sql.exec<Row>("SELECT * FROM results WHERE match_id=?", c.matchId).toArray()[0];
    const a = s.active;
    if (!r && (!a?.started || s.table || a.matchId !== c.matchId)) return;
    const players = r ? result(r).playerIds : a?.playerIds;
    if (
      c.game !== (r?.game ?? a?.game) ||
      !players?.includes(id) ||
      (c.winnerId !== null && !players.includes(c.winnerId))
    )
      return;
    if (!r) {
      if (!a) return;
      const first = this.insert(s, a, now, null, JSON.stringify({ [id]: c.winnerId }));
      if (first) return receipt(first);
      return;
    }
    if (!r.votes || !r.until || r.until <= now) return receipt({ ...r, until: null });
    const votes: Record<string, string | null> = JSON.parse(r.votes);
    if (id in votes) return receipt(r);
    votes[id] = c.winnerId;
    const all = Object.values(votes);
    const source =
      new Set(all).size > 1
        ? "disputed"
        : all.length === players.length
          ? "confirmed"
          : "unconfirmed";
    const pending = source === "unconfirmed";
    const updated = this.sql
      .exec<Row>(
        "UPDATE results SET source=?, winner=?,votes=?,until=? WHERE ordinal=? RETURNING *",
        source,
        source === "confirmed" ? c.winnerId : null,
        pending ? JSON.stringify(votes) : null,
        pending ? r.until : null,
        r.ordinal,
      )
      .one();
    if (source === "confirmed") this.score(s, updated, now);
    return receipt(updated);
  }
}
