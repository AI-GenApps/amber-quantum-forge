import { expect, test } from "bun:test";
import { random } from "../src/http";
import { admit, clearGame, day, depart, disconnect, participant } from "../src/saved-state";
import { fixture, now } from "./saved-fixture";

const vote = (matchId: string, winnerId: string | null) => ({
  type: "finish" as const,
  matchId,
  winnerId,
  game: "tic-tac-toe" as const,
});
test("a rematch waits for an explicit answer even after reconnect", () => {
  const { s, a, b, db, begin } = fixture(),
    f = vote(begin(), a.id);
  db.report(s, a.id, f, now);
  expect(db.next()).toBe(now + day);
  begin(now + 1);
  expect(db.next()).toBe(now + day);
  disconnect(s, b, now + 9000);
  expect(db.cleanup(s, now + 11000)).toEqual([]);
  admit(s, b, random(), b.profile, now + 12000);
  expect(db.cleanup(s, now + 21999)).toEqual([]);
  expect(db.cleanup(s, now + 22000)).toEqual([]);
  expect(db.report(s, b.id, { type: "noReport", matchId: f.matchId }, now + 22000)?.status).toBe(
    "saved",
  );
  expect(db.report(s, b.id, { ...f, winnerId: b.id }, now + 23000)?.status).toBe("saved");
  expect(db.cleanup(s, now + day)).toEqual([]);
  expect(db.standings(s).headToHead?.wins).toEqual([1, 0]);
});
test("a timely objection disputes the report even when the rematch has started", () => {
  const { s, a, b, db, begin } = fixture(),
    f = vote(begin(), a.id);
  db.report(s, a.id, f, now);
  begin(now + 1);
  expect(db.report(s, b.id, { ...f, winnerId: null }, now + 70000)?.status).toBe("disputed");
  expect(db.cleanup(s, now + day)).toEqual([]);
  expect(db.standings(s).headToHead?.wins).toEqual([0, 0]);
});
test("a replacement seat cannot trigger early acceptance", () => {
  const { s, a, db, begin } = fixture(),
    f = vote(begin(), null);
  db.report(s, a.id, f, now);
  s.members[1] = participant(random(), 4, a.profile, now, random());
  begin(now + 1);
  expect(db.cleanup(s, now + day - 1)).toEqual([]);
  expect(db.cleanup(s, now + day)[0]?.status).toBe("saved");
  expect(
    db.byGame(s, { type: "gameScores", requestId: random(), scope: "room" }).games[0]?.draws,
  ).toBe(1);
});
test("late awards preserve original streak order and agree with by-game and overall totals", () => {
  const { s, a, b, db, begin, sql } = fixture();
  for (const [index, winner] of [a, b, a, a].entries()) {
    const f = vote(begin(now + index), winner.id);
    db.report(s, a.id, f, now + index);
    if (index === 2) db.report(s, b.id, f, now + index);
  }
  expect(db.cleanup(s, now + day + 4)).toHaveLength(3);
  expect(db.standings(s).players.map((p) => p.totals.streak)).toEqual([2, 0]);
  for (const scope of ["room", "pair"] as const)
    expect(db.byGame(s, { type: "gameScores", scope, requestId: random() }).games[0]?.wins).toEqual(
      [3, 1],
    );
  expect(sql.query("SELECT wins,streak FROM totals WHERE id=?").all(a.id)).toEqual(
    Array(4).fill({ wins: 3, streak: 2 }),
  );
});
test("old final unconfirmed records never get reopened", () => {
  const { s, a, b, db, begin, sql } = fixture(),
    f = vote(begin(), a.id);
  db.report(s, a.id, f, now);
  sql.run("UPDATE results SET until=NULL,votes=NULL");
  expect(db.cleanup(s, now + day)).toEqual([]);
  expect(db.report(s, b.id, f, now + day)?.status).toBe("unconfirmed");
  expect(db.standings(s).headToHead?.wins).toEqual([0, 0]);
});
test("two disjoint pairs contribute one room draw each", () => {
  const { s, a, b, db, begin } = fixture();
  const f = vote(begin(), null);
  db.report(s, a.id, f, now);
  db.report(s, b.id, f, now);
  clearGame(s);
  const c = participant(random(), 2, a.profile, now, random()),
    d = participant(random(), 3, a.profile, now, random());
  s.members.push(c, d);
  depart(s, b.id);
  depart(s, a.id);
  s.selected = f.game;
  db.report(s, c.id, vote(begin(), null), now);
  db.cleanup(s, now + day);
  expect(
    db.history(s, { type: "history", scope: "room", requestId: random() }).results,
  ).toHaveLength(2);
  for (const scope of ["room", "pair"] as const)
    expect(db.byGame(s, { type: "gameScores", scope, requestId: random() }).games[0]?.draws).toBe(
      scope === "room" ? 2 : 1,
    );
});
test("all silent players must answer and nothing to report is not a draw", () => {
  const { s, a, b, cmd, db } = fixture("snakes-ladders");
  const c = participant(random(), 3, a.profile, now, random());
  s.members.push(c);
  for (const i of s.members.keys()) cmd(i, "ready");
  cmd(0, "start");
  for (const i of s.members.keys()) cmd(i, "ack");
  const matchId = s.active!.matchId;
  const none = { type: "noReport" as const, matchId };
  expect(db.report(s, b.id, none, now)).toBeUndefined();
  expect(
    db.report(s, a.id, { type: "finish", matchId, game: "snakes-ladders", winnerId: a.id }, now)
      ?.status,
  ).toBe("pending");
  for (const id of [b.id, b.id, random()]) expect(db.report(s, id, none, now)).toBeUndefined();
  expect(db.cleanup(s, now + day - 1)).toEqual([]);
  expect(db.report(s, c.id, none, now + day - 1)?.status).toBe("saved");
  expect(db.standings(s).players[0]?.totals.wins).toBe(1);
});
