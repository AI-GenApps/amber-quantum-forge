import { expect, test } from "bun:test";
import { nextChangeId, savedEvent } from "@repo/duo-protocol/party";
import { random } from "../src/http";
import { publish } from "../src/saved-delivery";
import { admit, depart, disconnect, participant } from "../src/saved-state";
import { fixture, now } from "./saved-fixture";

for (const game of ["chess", "tic-tac-toe", "snakes-ladders"] as const) {
  test(game + " changes are bound to a participant, request and match across reconnect", () => {
    const { s, a, b, begin, cmd, db } = fixture(game);
    const matchId = begin();
    if (game !== "chess") expect(cmd(1, "pause")).toBeTrue();
    const request = { matchId, requestId: nextChangeId() };
    expect(cmd(1, "reset")).toBeFalse();
    expect(cmd(0, "askChange", request)).toBeFalse();
    expect(cmd(1, "askChange", { ...request, revision: 0 })).toBeFalse();
    expect(cmd(1, "askChange", { ...request, matchId: random() })).toBeFalse();
    expect(cmd(1, "askChange", request)).toBeTrue();
    expect(cmd(1, "askChange", request)).toBeFalse();
    expect(cmd(1, "askChange", { ...request, requestId: random() })).toBeFalse();
    disconnect(s, a, now);
    admit(s, a, random(), a.profile, now);
    expect(s.active?.change?.from).toBe(b.id);
    expect(cmd(1, "keepPlaying", request)).toBeFalse();
    expect(cmd(0, "keepPlaying", { ...request, requestId: random() })).toBeFalse();
    expect(cmd(0, "keepPlaying", request)).toBeTrue();
    expect(cmd(1, "askChange", request)).toBeFalse();
    expect(
      cmd(1, "askChange", { ...request, requestId: nextChangeId(request.requestId) }),
    ).toBeTrue();
    expect(game === "chess" ? cmd(0, "abandon", { matchId }) : cmd(0, "reset")).toBeTrue();
    expect(s.active).toBeNull();
    expect(db.standings(s).recent).toEqual([]);
  });
}
test("a previous saved client is disconnected before receiving any event", () => {
  const { s, a, b, begin, db } = fixture();
  begin();
  const closed: number[] = [];
  const frames: string[][] = [[], []];
  const sockets = new Map(
    [a, b].map((m, i) => [
      m.connection,
      {
        readyState: 1,
        serializeAttachment: () => {},
        deserializeAttachment: () => ({
          connection: m.connection,
          until: 0,
          modern: !!i,
        }),
        close: (code: number) => closed.push(code),
        send: (raw: string) => {
          const event = savedEvent.parse(JSON.parse(raw));
          frames[i]?.push(event.type);
          if (event.type === "roomTools") expect(event.hostReady).toBeFalse();
        },
      } as unknown as WebSocket,
    ]),
  );
  publish(sockets, [], db, now, { s, publish: true, expired: [], deleted: false });
  expect(closed).toEqual([4003]);
  expect(frames).toEqual([[], ["roster", "standings", "roomTools"]]);
});
test("game totals exclude unconfirmed results and separate pairs from room players", () => {
  const { s, a, b, begin, db, cmd } = fixture();
  const scores = (scope: "pair" | "room") =>
    db.byGame(s, { type: "gameScores", requestId: random(), scope });
  for (const winnerId of [a.id, null]) {
    const matchId = begin();
    expect(cmd(1, "askChange", { matchId, requestId: nextChangeId() })).toBeTrue();
    const finish = { type: "finish" as const, game: "tic-tac-toe" as const, matchId, winnerId };
    db.report(s, a.id, finish, now);
    expect(s.active).toBeNull();
    if (winnerId) expect(scores("pair").games).toEqual([]);
    db.report(s, b.id, finish, now);
  }
  expect(scores("pair").games).toEqual([{ game: "tic-tac-toe", wins: [1, 0], draws: 1 }]);
  s.members.push(participant(random(), 5, a.profile, now, random()));
  expect(scores("pair").games).toEqual([]);
  expect(scores("room").games).toEqual([{ game: "tic-tac-toe", wins: [1, 0, 0], draws: 1 }]);
  expect(savedEvent.safeParse(scores("room")).success).toBeTrue();
});

test("most played comes first and the overall row never becomes a game", () => {
  const { sql, s, db, a, b } = fixture();
  const scope = [a.id, b.id].sort().join("");
  for (const [game, wins, draws] of [
    ["*", 4, 1],
    ["chess", 1, 0],
    ["tic-tac-toe", 3, 1],
  ] as const) {
    sql.run("INSERT INTO totals VALUES(?,?,?,?,?,?,?,?)", [
      scope,
      a.id,
      game,
      wins,
      0,
      draws,
      0,
      0,
    ]);
    sql.run("INSERT INTO totals VALUES(?,?,?,?,?,?,?,?)", [
      scope,
      b.id,
      game,
      0,
      wins,
      draws,
      0,
      0,
    ]);
  }
  expect(db.byGame(s, { type: "gameScores", scope: "pair", requestId: random() }).games).toEqual([
    { game: "tic-tac-toe", wins: [3, 0], draws: 1 },
    { game: "chess", wins: [1, 0], draws: 0 },
  ]);
});
test("room totals survive replacement of both original players", () => {
  const { s, a, b, db, begin } = fixture();
  const finish = {
    type: "finish" as const,
    game: "tic-tac-toe" as const,
    matchId: begin(),
    winnerId: a.id,
  };
  for (const p of [a, b]) db.report(s, p.id, finish, now);
  s.members.push(participant(random(), 5, a.profile, now, random()));
  depart(s, a.id);
  depart(s, b.id);
  s.members.push(participant(random(), 2, b.profile, now, random()));
  const result = db.byGame(s, { type: "gameScores", scope: "room", requestId: random() });
  expect(result.games).toEqual([
    { game: "tic-tac-toe", wins: [0, 0], draws: 0, formerWins: [1, 0] },
  ]);
  expect(JSON.stringify(result)).not.toContain(a.id);
});
test("a previously declined request stays declined after another request", () => {
  const { cmd, begin } = fixture();
  const matchId = begin();
  const first = { matchId, requestId: nextChangeId() };
  for (const request of [first, { matchId, requestId: nextChangeId(first.requestId) }]) {
    expect(cmd(1, "askChange", request)).toBeTrue();
    expect(cmd(0, "keepPlaying", request)).toBeTrue();
  }
  expect(cmd(1, "askChange", first)).toBeFalse();
});
