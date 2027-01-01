import { profile as playerProfile } from "@repo/duo-protocol";
import { type Choice, players as defaults } from "@repo/duo-protocol/party";
import type {
  LobbyData,
  Receipt,
  Result,
  SavedCommand,
  Totals,
} from "@repo/duo-protocol/saved-party";
import { gameScores, pairKey as pair } from "./game-scores";
import { reset } from "./party-state";
import { type Row, score } from "./result-score";
import { currentSchema, schema } from "./saved-sql";
import { type Active, clearGame, day, type Saved } from "./saved-state";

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
  private pending() {
    return this.sql
      .exec<Row>("SELECT * FROM results WHERE until IS NOT NULL ORDER BY until,ordinal")
      .toArray();
  }
  private settle(s: Saved, r: Row) {
    const votes = Object.values(
      JSON.parse(r.votes ?? "{}") as Record<string, string | null | false>,
    ).filter((v) => v !== false);
    const winner = votes[0];
    if (winner === undefined || !votes.every((v) => v === winner))
      throw Error("Invalid pending votes");
    const row = this.sql
      .exec<Row>(
        "UPDATE results SET source='confirmed',winner=?,until=NULL,votes=NULL WHERE ordinal=? AND until IS NOT NULL RETURNING *",
        winner,
        r.ordinal,
      )
      .one();
    score(this.sql, s, row, Math.max(s.lastPlayedAt ?? 0, row.finished_at));
    return receipt(row);
  }
  cleanup(s: Saved, now: number) {
    return this.pending()
      .filter((r) => r.until! <= now)
      .map((r) => this.settle(s, r));
  }
  next() {
    return this.pending()[0]?.until ?? 0;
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
  standings(s: Saved, room = false): LobbyData {
    const key = room ? null : pair(ids(s));
    const players = s.members.map(({ id, seat, profile, displaySeat }) => {
      // The name stays "Player": each phone and TV words it for its own language.
      const identity = defaults[displaySeat - 1];
      if (profile.name === "Player" && identity) {
        profile = { ...profile, avatar: playerProfile.shape.avatar.parse(identity[0]) };
      }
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
      settings: {
        ...s.style,
        eligible: s.members
          .filter((m) => !m.awaitingRoster && !m.temporary && m.id !== s.ownerId)
          .map((m) => m.id),
        seats: Object.fromEntries(s.members.map((m) => [m.id, m.displaySeat])),
      },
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
      if (s.finished?.matchId !== a.matchId) {
        const v = a.feed?.value;
        s.finished = {
          matchId: a.matchId,
          players: a.playerIds,
          blueStarts: a.blueStarts,
          lastCell: a.lastCell,
          ...(v?.game === "snakes-ladders" ? { race: v.board } : { phone: v }),
        };
      }
      s.nextOrdinal++;
      s.afterMatchId = a.matchId;
      s.active = null;
      reset(s, "result");
      if (!votes) score(this.sql, s, row, now);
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
  obsolete(s: Saved, matchId: string) {
    return (
      s.active?.matchId !== matchId &&
      s.quarantine?.active?.matchId !== matchId &&
      !this.sql.exec("SELECT 1 FROM results WHERE match_id=?", matchId).toArray().length
    );
  }
  report(
    s: Saved,
    id: string,
    c: Extract<SavedCommand, { type: "finish" | "noReport" }>,
    now: number,
    arrival = now,
  ) {
    const r = this.sql.exec<Row>("SELECT * FROM results WHERE match_id=?", c.matchId).toArray()[0];
    const a = s.active;
    if (!r && (!a?.started || s.table || a.matchId !== c.matchId)) return;
    const players = r ? result(r).playerIds : a?.playerIds;
    if (
      !players?.includes(id) ||
      (c.type === "finish" &&
        (c.game !== (r?.game ?? a?.game) || (c.winnerId !== null && !players.includes(c.winnerId))))
    )
      return;
    if (!r) {
      if (!a || c.type === "noReport") return;
      const first = this.insert(s, a, now, null, JSON.stringify({ [id]: c.winnerId }));
      if (first) return receipt(first);
      return;
    }
    if (!r.votes || !r.until) return c.type === "finish" ? receipt(r) : undefined;
    if (r.until <= arrival) return this.settle(s, r);
    const votes: Record<string, string | null | false> = JSON.parse(r.votes);
    if (id in votes && (votes[id] !== false || c.type === "noReport"))
      return c.type === "finish" ? receipt(r) : undefined;
    votes[id] = c.type === "finish" ? c.winnerId : false;
    const all = Object.values(votes).filter((v) => v !== false);
    const source =
      new Set(all).size > 1
        ? "disputed"
        : Object.keys(votes).length === players.length
          ? "confirmed"
          : "unconfirmed";
    const pending = source === "unconfirmed";
    const updated = this.sql
      .exec<Row>(
        "UPDATE results SET source=?, winner=?,votes=?,until=? WHERE ordinal=? RETURNING *",
        source,
        source === "confirmed" ? (all[0] ?? null) : null,
        pending ? JSON.stringify(votes) : null,
        pending ? r.until : null,
        r.ordinal,
      )
      .one();
    if (source === "confirmed") score(this.sql, s, updated, now);
    if (source === "disputed" && s.pair && s.phase === "result" && s.afterMatchId === c.matchId)
      clearGame(s);
    return pending && c.type === "noReport" ? undefined : receipt(updated);
  }
}
