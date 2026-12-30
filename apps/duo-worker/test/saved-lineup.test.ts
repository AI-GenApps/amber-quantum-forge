import { expect, test } from "bun:test";
import { contests, pairGames, tables } from "@repo/duo-protocol/games";
import { grace } from "@repo/duo-protocol/party";
import { random } from "../src/http";
import { duel, lineup } from "../src/lineup";
import { authenticate, manage } from "../src/saved-members";
import { SavedParty } from "../src/saved-party";
import {
  admit,
  clearGame,
  depart,
  disconnect,
  participant,
  projection,
  pruneSaved,
  supported,
} from "../src/saved-state";
import { cores } from "../src/table";
import { fixture, now } from "./saved-fixture";
import { setup } from "./saved-runtime";

function room() {
  const x = fixture();
  const { s, a, b, cmd, db } = x;
  clearGame(s);
  const c = participant(random(), 3, a.profile, now, random());
  const d = participant(random(), 5, a.profile, now, random());
  s.members.splice(1, 0, c);
  s.members.push(d);
  const players = [b.id, c.id];
  expect(cmd(1, "pickPlayers", { players })).toBeFalse();
  expect(cmd(0, "pickPlayers", { players: [a.id, a.id] })).toBeFalse();
  expect(cmd(0, "pickPlayers", { players })).toBeTrue();
  const start = () => {
    expect(cmd(0, "select", { game: "tic-tac-toe" })).toBeTrue();
    const ids = lineup(s).players;
    for (const id of ids)
      expect(
        cmd(
          s.members.findIndex((m) => m.id === id),
          "pairReady",
        ),
      ).toBeTrue();
    expect(s.active?.playerIds).toEqual(ids);
    return s.active!.matchId;
  };
  const finish = (winnerId: string | null) => {
    const matchId = start();
    const [first, second] = s.active!.playerIds;
    const result = { type: "finish", game: "tic-tac-toe", matchId, winnerId } as const;
    expect(db.report(s, first!, result, now)?.status).toBe("pending");
    expect(db.report(s, second!, result, now)?.status).toBe("saved");
    expect(supported(structuredClone(s))).toBeTrue();
  };
  return { ...x, c, d, start, finish };
}
test("owner selects seats 4 and 3, winner stays, longest playing draws out and only players score", () => {
  const { s, a, b, c, d, finish, db } = room();
  finish(c.id);
  expect(lineup(s)).toEqual({ players: [c.id, a.id], waiting: [d.id, b.id] });
  expect(db.standings(s).players.map((p) => p.totals.losses)).toEqual([0, 0, 1, 0]);
  expect(
    db.byGame(s, { type: "gameScores", scope: "room", requestId: random() }).games[0]?.wins,
  ).toEqual([0, 1, 0, 0]);
  finish(null);
  expect(lineup(s)).toEqual({ players: [a.id, d.id], waiting: [b.id, c.id] });
  depart(s, d.id);
  depart(s, a.id);
  expect(db.standings(s).headToHead).toEqual({
    playerIds: [s.members[0]!.id, s.members[1]!.id],
    wins: s.members[0]!.id === c.id ? [1, 0] : [0, 1],
    draws: 0,
  });
});

test("watchers cannot ready, pause, abort or report and their connection does not affect the match", () => {
  const { s, a, b, c, d, cmd, db, start } = room();
  disconnect(s, d, now);
  const matchId = start();
  const epochs = [b.epoch, c.epoch];
  expect(cmd(0, "pause")).toBeFalse();
  expect(cmd(0, "abort")).toBeFalse();
  expect(cmd(0, "pickPlayers", { players: [b.id, d.id] })).toBeFalse();
  expect(
    db.report(s, a.id, { type: "finish", game: "tic-tac-toe", matchId, winnerId: b.id }, now),
  ).toBeUndefined();
  admit(s, a, random(), a.profile, now);
  pruneSaved(s, now + grace, () => true);
  expect(s.phase).toBe("playing");
  expect([b.epoch, c.epoch]).toEqual(epochs);
  depart(s, a.id);
  expect(s.active?.matchId).toBe(matchId);
  expect(supported(s)).toBeTrue();
  expect([b.epoch, c.epoch]).toEqual(epochs);
  depart(s, c.id);
  expect(s.active).toBeNull();
  expect(db.standings(s).recent).toEqual([]);
});

test("offline people keep priority, abandoning keeps the line, arrivals join the back", () => {
  const { s, a, b, c, d, start, finish, cmd } = room();
  disconnect(s, a, now);
  finish(b.id);
  expect(lineup(s).players).toEqual([b.id, d.id]);
  start();
  admit(s, a, random(), a.profile, now);
  const request = authenticate(s, random(), a.profile, random(), s.invite, now);
  if (typeof request === "number") throw Error("No request");
  expect(manage(s, { type: "approve", id: request.id }, "", now)).toBeTrue();
  expect(s.phase).toBe("playing");
  expect(lineup(s)).toEqual({ players: [b.id, d.id], waiting: [a.id, c.id, request.id] });
  expect(cmd(0, "reset")).toBeTrue();
  expect(lineup(s)).toEqual({ players: [b.id, a.id], waiting: [d.id, c.id, request.id] });
  depart(s, b.id);
  expect(lineup(s).players).toEqual([a.id, d.id]);
});

test("only the chosen pair sees the table, readies, acknowledges and moves after reload", () => {
  const { s, a, b, c, cmd } = room();
  expect(cmd(0, "select", { game: "chess" })).toBeTrue();
  expect(cmd(0, "ready")).toBeFalse();
  for (const type of ["ready", "ack"]) for (const i of [1, 2]) expect(cmd(i, type)).toBeTrue();
  expect(s.table?.seats).toEqual([4, 3]);
  Object.assign(s, structuredClone(s));
  expect(supported(s)).toBeTrue();
  const watcher = projection(s, a.id);
  expect(watcher.table).toBeUndefined();
  expect(watcher.lineup?.turn).toBe(b.seat);
  const move = {
    action: cores.chess.legalActions?.(s.table?.state, "p1")[0],
    seq: 0,
    matchId: s.active?.matchId,
  };
  expect(cmd(0, "move", move)).toBeFalse();
  expect(cmd(2, "move", move)).toBeTrue();
  expect(projection(s, c.id).table?.turn).toBe(c.seat);
  depart(s, a.id);
  expect(supported(s)).toBeTrue();
  expect(s.table?.seq).toBe(1);
});

test("a fresh Durable Object retains the line and active pair after a watcher joins", async () => {
  const x = setup();
  const request = authenticate(x.s, random(), x.a.profile, random(), x.s.invite, Date.now());
  if (typeof request === "number") throw Error("Request rejected");
  x.socket(request.connection);
  await x.send(x.host, { type: "approve", id: request.id });
  const next = new SavedParty(x.ctx, x.env);
  expect(await next.run()).toBeTrue();
  expect(x.state().active?.matchId).toBe(x.finish.matchId);
  expect(lineup(x.state())).toEqual({
    players: [x.a.id, x.s.members[1]!.id],
    waiting: [request.id],
  });
});

test("watchers receive only the public turn and score, including for private tables", () => {
  for (const game of tables.filter(duel)) {
    const { s, a, b, c, cmd } = room();
    expect(cmd(0, "select", { game })).toBeTrue();
    for (const type of ["ready", "ack"]) for (const i of [1, 2]) expect(cmd(i, type)).toBeTrue();
    const watcher = projection(s, a.id);
    expect(watcher.table).toBeUndefined();
    expect(watcher.lineup?.players).toEqual([b.id, c.id]);
    expect(watcher.lineup?.turn).toBe(s.table!.turn);
    if (game === "pair-flip") expect(watcher.lineup?.scores).toEqual([0, 0]);
    expect(projection(s, c.id).table?.game).toBe(game);
    expect(supported(s)).toBeTrue();
  }
});

test("every phone game starts on the chosen pair without watcher votes", () => {
  for (const game of pairGames.filter(duel)) {
    const { s, a, b, c, cmd } = room();
    expect(cmd(0, "select", { game })).toBeTrue();
    expect(cmd(0, "pairReady", { game })).toBeFalse();
    expect(cmd(1, "pairReady", { game })).toBeTrue();
    expect(cmd(2, "pairReady", { game })).toBeTrue();
    expect(s.phase).toBe("playing");
    expect(s.active?.playerIds).toEqual([b.id, c.id]);
    expect(supported(s)).toBeTrue();
    expect(projection(s, a.id).lineup?.waiting).toContain(a.id);
  }
});

test("conflicting reports release the pair without rotating and late votes cannot affect a new match", () => {
  const { s, b, c, start, db } = room();
  const matchId = start();
  const report = { type: "finish", game: "tic-tac-toe", matchId, winnerId: b.id } as const;
  expect(db.report(s, b.id, report, now)?.status).toBe("pending");
  expect(db.report(s, c.id, { ...report, winnerId: c.id }, now)?.status).toBe("disputed");
  expect(s.selected).toBeNull();
  expect(lineup(s).players).toEqual([b.id, c.id]);
  const next = start();
  expect(db.report(s, c.id, report, now)?.status).toBe("disputed");
  expect(s.active?.matchId).toBe(next);
  expect(db.standings(s).recent).toEqual([]);
});

test("a third member joining after a two-person result opens the lobby without replaying the win", () => {
  const { s, a, b, db, begin } = fixture();
  const report = { type: "finish", game: "tic-tac-toe", matchId: begin(), winnerId: b.id } as const;
  for (const p of [a, b]) db.report(s, p.id, report, now);
  expect(s.phase).toBe("result");
  const request = authenticate(s, random(), a.profile, random(), s.invite, now);
  if (typeof request === "number") throw Error("No request");
  expect(manage(s, { type: "approve", id: request.id }, "", now)).toBeTrue();
  expect(s.selected).toBeNull();
  expect(lineup(s).players).toEqual([a.id, b.id]);
  expect(db.standings(s).recent).toHaveLength(1);
  expect(supported(s)).toBeTrue();
});

test("watching owner leaves during Chess, the new owner keeps black and wins by checkmate", () => {
  const { s, a, b, c, d, cmd, db } = room();
  b.joinedAt = d.joinedAt = now + 1;
  expect(cmd(0, "select", { game: "chess" })).toBeTrue();
  for (const type of ["ready", "ack"]) for (const i of [1, 2]) expect(cmd(i, type)).toBeTrue();
  const matchId = s.active!.matchId;
  const epochs = [b.epoch, c.epoch];
  const table = s.table!;
  for (const [seq, [from, to]] of [
    [13, 21],
    [52, 36],
    [14, 30],
    [59, 31],
  ].entries()) {
    if (seq === 1) depart(s, a.id);
    const player = seq % 2 ? c : b;
    expect(table.turn).toBe(player.seat);
    expect(
      cmd(s.members.indexOf(player), "move", { matchId, seq, action: { from, to, promotion: 0 } }),
    ).toBeTrue();
    expect(supported(s)).toBeTrue();
  }
  expect(s.ownerId).toBe(c.id);
  expect([b.epoch, c.epoch]).toEqual(epochs);
  expect(db.standings(s).recent[0]).toMatchObject({ winnerId: c.id, playerIds: [b.id, c.id] });
  expect(projection(s, d.id, table).finalTable).toBeUndefined();
  expect(projection(s, c.id, table).finalTable).toMatchObject({ winner: 1, seq: 4, turn: null });
});

test("phone reports still credit the original pair after a watching owner departs", () => {
  const { s, a, b, c, d, start, db } = room();
  b.joinedAt = d.joinedAt = now + 1;
  const report = { type: "finish", game: "tic-tac-toe", matchId: start(), winnerId: b.id } as const;
  const epochs = [b.epoch, c.epoch];
  depart(s, a.id);
  expect(s.ownerId).toBe(c.id);
  expect(s.active?.seatToId).toEqual({ 1: c.id, 4: b.id });
  expect([b.epoch, c.epoch]).toEqual(epochs);
  expect(supported(s)).toBeTrue();
  for (const player of [b, c]) db.report(s, player.id, report, now);
  expect(db.standings(s).recent[0]).toMatchObject({ winnerId: b.id, playerIds: [b.id, c.id] });
  expect(lineup(s).players).toEqual([b.id, d.id]);
});

test("the last watcher leaving restores two-person results and rematches", () => {
  const { s, a, b, c, d, start, cmd, db } = room();
  const report = { type: "finish", game: "tic-tac-toe", matchId: start(), winnerId: b.id } as const;
  depart(s, d.id);
  depart(s, a.id);
  for (const player of [b, c]) db.report(s, player.id, report, now);
  expect(s.phase).toBe("result");
  for (const i of [0, 1]) expect(cmd(i, "pairReady")).toBeTrue();
  expect(s.active?.playerIds).toEqual([b.id, c.id]);
  expect(supported(s)).toBeTrue();
});

test("late confirmation after the owner moves on cannot rotate a new game", () => {
  const { s, b, c, start, cmd, db } = room();
  const report = { type: "finish", game: "tic-tac-toe", matchId: start(), winnerId: c.id } as const;
  expect(db.report(s, b.id, report, now)?.status).toBe("pending");
  expect(cmd(0, "reset")).toBeTrue();
  const next = start();
  for (const p of [c, b]) expect(db.report(s, p.id, report, now)?.status).toBe("saved");
  expect(s.active?.matchId).toBe(next);
  expect(lineup(s).players).toEqual([b.id, c.id]);
  expect(db.standings(s).recent).toHaveLength(1);
});

for (const game of contests)
  test(game + " seats all four members even after picking a duel pair", () => {
    const { s, cmd } = room();
    expect(cmd(0, "select", { game })).toBeTrue();
    for (const type of ["ready", "ack"])
      for (const i of [0, 1, 2, 3]) expect(cmd(i, type)).toBeTrue();
    expect(s.phase).toBe("playing");
    for (const m of s.members) {
      const r = projection(s, m.id);
      expect(r.lineup).toBeUndefined();
      expect(r.table?.game).toBe(game);
      expect(r.participants).toEqual(game === "ludo" ? s.line : s.members.map((p) => p.id));
    }
    expect(supported(s)).toBeTrue();
  });
