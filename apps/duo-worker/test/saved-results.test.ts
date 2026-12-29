import { expect, test } from "bun:test";
import { random } from "../src/http";
import { day, depart, participant } from "../src/saved-state";
import { fixture, now } from "./saved-fixture";

const finish = (matchId: string, winnerId: string | null) => ({
  type: "finish" as const,
  matchId,
  winnerId,
  game: "tic-tac-toe" as const,
});
const history = { type: "history" as const, scope: "room" as const, requestId: random() };
test("only frozen participants agree, even after rematch, and the original ordinal controls streaks", () => {
  const { s, a, b, db, begin, cmd } = fixture();
  const first = begin();
  expect(cmd(1, "pairReady", { afterMatchId: null })).toBeFalse();
  expect(s.active?.matchId).toBe(first);
  expect(db.report(s, a.id, finish(first, random()), now)).toBeUndefined();
  expect(db.report(s, random(), finish(first, a.id), now)).toBeUndefined();
  expect(db.report(s, a.id, finish(random(), a.id), now)).toBeUndefined();
  expect(db.report(s, a.id, { ...finish(first, a.id), game: "chess" }, now)).toBeUndefined();
  expect(db.report(s, b.id, finish(first, b.id), now)?.status).toBe("pending");
  expect(db.report(s, b.id, finish(first, a.id), now)?.status).toBe("pending");
  expect(db.history(s, history).results[0]).toMatchObject({
    source: "unconfirmed",
    winnerId: null,
  });
  expect(db.standings(s).headToHead?.wins).toEqual([0, 0]);
  const second = begin(now + 1);
  expect(second).not.toBe(first);
  db.report(s, a.id, finish(second, a.id), now + 2);
  expect(db.report(s, b.id, finish(second, a.id), now + 2)?.ordinal).toBe(2);
  expect(db.report(s, a.id, finish(first, b.id), now + 3)?.status).toBe("saved");
  expect(db.report(s, b.id, finish(second, b.id), now + 4)?.status).toBe("saved");
  expect(db.standings(s).players.map((p) => p.totals.streak)).toEqual([1, 0]);
  expect(db.standings(s).headToHead?.wins).toEqual([1, 1]);
  expect(s.nextOrdinal).toBe(3);
  expect(s.lastPlayedAt).toBe(now + 3);
});
test("disagreement, missing confirmations and aborted games never award points", () => {
  const { s, a, b, db, begin, cmd } = fixture();
  const conflict = begin();
  db.report(s, a.id, finish(conflict, a.id), now);
  expect(db.report(s, b.id, finish(conflict, b.id), now)?.status).toBe("disputed");
  const missing = begin();
  db.report(s, a.id, finish(missing, a.id), now);
  expect(db.cleanup(now + day - 1)).toEqual([]);
  expect(db.cleanup(now + day)[0]?.status).toBe("unconfirmed");
  expect(db.cleanup(now + day)).toEqual([]);
  expect(db.report(s, b.id, finish(missing, a.id), now + day)?.status).toBe("unconfirmed");
  const aborted = begin();
  cmd(0, "abort");
  expect(db.report(s, a.id, finish(aborted, null), now)).toBeUndefined();
  expect(db.standings(s).headToHead?.wins).toEqual([0, 0]);
  expect(db.history(s, history).results.map((r) => r.source)).toEqual(["unconfirmed", "disputed"]);
});
test("rollback between finalization and totals preserves retry", () => {
  const { s, db, a, b, sql, begin } = fixture();
  const f = finish(begin(), a.id);
  db.report(s, a.id, f, now);
  sql.run(
    "CREATE TRIGGER broken BEFORE INSERT ON totals BEGIN SELECT RAISE(ABORT,'interrupted'); END",
  );
  expect(() => sql.transaction(() => db.report(s, b.id, f, now))()).toThrow("interrupted");
  expect(db.history(s, history).results[0]?.source).toBe("unconfirmed");
  sql.run("DROP TRIGGER broken");
  expect(db.report(s, b.id, f, now)?.status).toBe("saved");
  expect(db.standings(s).headToHead?.wins).toEqual([1, 0]);
});
test("exclusive cursor, filters, room totals, draws and seat reuse", () => {
  const { s, a, b, db, begin } = fixture();
  for (let i = 0; i < 24; i++) {
    const f = finish(begin(), i === 23 ? null : a.id);
    db.report(s, a.id, f, now);
    db.report(s, b.id, f, now);
  }
  const page = db.history(s, history);
  expect(page.results).toHaveLength(20);
  expect(page.nextBefore).toBe(5);
  expect(db.history(s, { ...history, before: 5 }).results.map((r) => r.ordinal)).toEqual([
    4, 3, 2, 1,
  ]);
  expect(db.history(s, { ...history, game: "chess" }).results).toEqual([]);
  expect(db.standings(s).recent).toHaveLength(5);
  expect(db.standings(s).players[0]?.totals).toEqual({ wins: 23, losses: 0, draws: 1, streak: 0 });
  depart(s, b.id);
  s.members.push(participant("new", 4, a.profile, now, "c"));
  expect(db.standings(s).recent).toEqual([]);
  expect(db.standings(s).headToHead?.wins).toEqual([0, 0]);
  s.members.push(participant("third", 3, a.profile, now, "d"));
  expect(db.standings(s).players[0]?.totals.wins).toBe(23);
  expect(db.standings(s).headToHead).toBeNull();
});
test("bounded pending queue releases capacity without losing history", () => {
  const { s, a, b, db, begin, cmd } = fixture();
  for (let i = 0; i < 16; i++) db.report(s, a.id, finish(begin(), b.id), now);
  expect(db.full()).toBeTrue();
  cmd(0, "pairReady");
  expect(cmd(1, "pairReady")).toBe("capacity");
  expect(s.active).toBeNull();
  expect(db.outstanding(b.id)).toHaveLength(16);
  expect(db.cleanup(now + day)).toHaveLength(16);
  expect(db.full()).toBeFalse();
  expect(db.history(s, history).results).toHaveLength(16);
});
test("all Snakes participants must confirm", () => {
  const { s, a, b, db, cmd, begin } = fixture("snakes-ladders");
  const third = participant("third", 3, a.profile, now, "c");
  s.members.push(third);
  cmd(2, "ready");
  const f = { ...finish(begin(), third.id), game: "snakes-ladders" as const };
  expect(db.report(s, b.id, f, now)).toBeUndefined();
  cmd(2, "ack");
  expect(db.report(s, b.id, f, now)?.status).toBe("pending");
  expect(db.report(s, a.id, f, now)?.status).toBe("pending");
  expect(db.standings(s).players[2]?.totals.wins).toBe(0);
  expect(db.report(s, third.id, f, now + day - 1)?.status).toBe("saved");
  expect(db.standings(s).players[2]?.totals.wins).toBe(1);
});
test("scored recents survive pending and expired reports with durable match identities", () => {
  const { s, a, b, db, begin, sql } = fixture();
  for (let i = 0; i < 5; i++) {
    const c = finish(begin(), a.id);
    db.report(s, a.id, c, now);
    db.report(s, b.id, c, now);
  }
  const scored = db.standings(s).recent;
  expect(scored.every((r) => r.status === "saved" && r.matchId.length === 64)).toBeTrue();
  const missing = Array.from({ length: 6 }, () => beginAndReport());
  function beginAndReport() {
    const id = begin();
    db.report(s, a.id, finish(id, a.id), now);
    return id;
  }
  expect(db.standings(s).recent).toEqual(scored);
  expect(db.history(s, history).results[0]).toMatchObject({
    matchId: missing.at(-1),
    status: "pending",
  });
  db.cleanup(now + day);
  expect(db.standings(s).recent).toEqual(scored);
  expect(db.outstanding(b.id)).toContainEqual({
    type: "receipt",
    ordinal: 11,
    status: "unconfirmed",
    matchId: missing.at(-1) ?? "",
  });
  expect(db.history(s, history).results[0]?.status).toBe("unconfirmed");
  expect(
    sql
      .query("SELECT wins FROM totals WHERE game='tic-tac-toe' AND scope='room' AND id=?")
      .get(a.id),
  ).toEqual({ wins: 5 });
});
test("paused Snakes can resume by host and preserve result identity", () => {
  const { s, a, b, cmd, db, begin } = fixture("snakes-ladders");
  const matchId = begin();
  cmd(0, "pause");
  expect(cmd(0, "start")).toBeTrue();
  expect(s.phase).toBe("starting");
  cmd(1, "ack");
  cmd(0, "ack");
  const c = { ...finish(matchId, a.id), game: "snakes-ladders" as const };
  db.report(s, a.id, c, now);
  expect(s.afterMatchId).toBe(matchId);
  expect(db.report(s, b.id, c, now)?.status).toBe("saved");
});
