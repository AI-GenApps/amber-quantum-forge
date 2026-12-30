import { expect, test } from "bun:test";
import { contests } from "@repo/duo-protocol/games";
import { move } from "@repo/duo-protocol/table";
import { tvFrame } from "@repo/duo-protocol/tv";
import { gameScores } from "../src/game-scores";
import { random } from "../src/http";
import { SavedParty } from "../src/saved-party";
import {
  admit,
  clearGame,
  depart,
  disconnect,
  participant,
  projection,
  supported,
} from "../src/saved-state";
import { frame } from "../src/tv-view";
import { fixture, now } from "./saved-fixture";
import { setup } from "./saved-runtime";

const bowl = { type: "roll", x: 0, dx: 0, dy: -180, curve: 0, speed: 1600 };
const dart = { type: "dart", dx: 0, dy: -50, travel: 50, held: 10, age: 30 };
for (const game of contests) {
  const action = game === "dice-sheet" ? { type: "roll" } : game === "dart-board" ? dart : bowl;
  test(
    game +
      " only seats online members, waits on disconnect, resumes and ends without credit on departure",
    () => {
      const { s, a, b, cmd, db } = fixture(game);
      clearGame(s);
      const c = participant(random(), 5, a.profile, now, random());
      s.members.push(c);
      disconnect(s, c, now);
      expect(cmd(0, "select", { game })).toBeTrue();
      for (const type of ["ready", "ack"]) for (const i of [0, 1]) expect(cmd(i, type)).toBeTrue();
      expect(s.active?.playerIds).toEqual([a.id, b.id]);
      const matchId = s.active!.matchId;
      const send = (i: number, seq: number) => cmd(i, "move", { action, seq, matchId });
      admit(s, c, random(), c.profile, now);
      expect(send(2, 0)).toBeFalse();
      expect(send(1, 0)).toBeFalse();
      disconnect(s, a, now);
      expect(frame(s, db, now).members[0]?.online).toBeFalse();
      expect(send(0, 0)).toBeFalse();
      admit(s, a, random(), a.profile, now);
      expect(send(0, 0)).toBeTrue();
      expect(send(0, 0)).toBeFalse();
      const copy = structuredClone(s);
      expect(supported(copy)).toBeTrue();
      const screen = frame(copy, db, now);
      expect(projection(s, b.id).table!.view).toEqual(screen.contest!.view);
      expect(projection(s, c.id).table!.view).toEqual(screen.contest!.view);
      expect(screen.players).toEqual([1, 4]);
      expect(
        tvFrame.safeParse({
          ...screen,
          contest: { ...screen.contest, view: { ...screen.contest?.view, secret: random() } },
        }).success,
      ).toBeFalse();
      depart(s, c.id);
      expect(s.active?.matchId).toBe(matchId);
      expect(s.table).toEqual(copy.table);
      expect(supported(s)).toBeTrue();
      depart(s, b.id);
      expect(s.table).toBeUndefined();
      expect(db.standings(s).recent).toHaveLength(0);
    },
  );
  test(game + " survives Worker eviction with exact position and sequence", async () => {
    const { ctx, env, state, host, guest } = setup();
    clearGame(state());
    const send = async (ws: WebSocket, type: string, extra = {}) => {
      const { revision, generation } = state();
      await new SavedParty(ctx, env).message(
        ws,
        JSON.stringify({ type, generation, revision, ...extra }),
      );
    };
    await send(host, "select", { game });
    for (const type of ["ready", "ack"]) for (const ws of [host, guest]) await send(ws, type);
    const matchId = state().active!.matchId;
    await send(guest, "move", { matchId, action, seq: 0 });
    const prior = structuredClone(state().table);
    expect(prior?.seq).toBe(1);
    await send(guest, "move", { matchId, action, seq: 0 });
    expect(state().table).toEqual(prior);
    expect(supported(state())).toBeTrue();
  });
  test(game + " credits all three seats, By game and a rotated rematch", () => {
    const { s, cmd, a, db, storage } = fixture(game);
    clearGame(s);
    s.members.push(participant(random(), 5, a.profile, now, random()));
    expect(cmd(0, "select", { game })).toBeTrue();
    const start = () => {
      for (const type of ["ready", "ack"])
        for (const i of [0, 1, 2]) expect(cmd(i, type)).toBeTrue();
    };
    start();
    for (let i = 0; s.table?.turn && i < 200; i++) {
      const t = s.table;
      if (!("contest" in t)) throw Error();
      const v = t.state;
      const index = s.members.findIndex((p) => p.seat === t.turn);
      const action =
        v.game === "dice-sheet"
          ? v.hand.rollsLeft === 3
            ? { type: "roll" }
            : { type: "score", row: v.rows[index]!.entries.indexOf(null) }
          : v.game === "dart-board"
            ? { ...dart, dy: index ? -90 : -50, travel: 90 }
            : { ...bowl, dx: index ? 90 : 0 };
      expect(cmd(index, "move", { seq: t.seq, matchId: s.active!.matchId, action })).toBeTrue();
    }
    expect(s.phase).toBe("result");
    expect(supported(s)).toBeTrue();
    const winner = s.table!.winner;
    if (game !== "dice-sheet") expect(winner).toBe(1);
    const scores = gameScores(storage, s, {
      type: "gameScores",
      scope: "room",
      requestId: random(),
    });
    expect(scores.games[0]?.wins).toEqual(s.members.map((m) => Number(m.seat === winner)));
    const data = db.standings(s);
    expect(data.recent[0]?.playerIds).toEqual(s.members.map((m) => m.id));
    for (const m of data.players)
      expect(m.totals).toMatchObject({
        wins: Number(m.seat === winner),
        draws: Number(winner === null),
        losses: Number(winner !== null && m.seat !== winner),
      });
    expect(s.table!.state).toEqual(frame(s, db, now).last?.contest?.view);
    start();
    expect(s.table?.turn).toBe(4);
  });
}
test("throw bounds and extra fields are enforced before dispatch", () => {
  for (const action of [
    { ...bowl, x: 16 },
    { ...bowl, speed: Infinity },
    { ...dart, held: 481 },
    { ...dart, dx: 9999 },
    { type: "roll", dice: [6, 6, 6, 6, 6] },
  ])
    expect(
      move.safeParse({ type: "move", revision: 1, generation: 1, seq: 0, action }).success,
    ).toBeFalse();
});

test("returning watchers get no credit or rematch seat until the owner selects again", () => {
  const { s, a, b, cmd, db, storage } = fixture("dart-board");
  clearGame(s);
  const c = participant(random(), 5, a.profile, now, random());
  s.members.push(c);
  disconnect(s, c, now);
  expect(cmd(0, "select", { game: "dart-board" })).toBeTrue();
  for (const type of ["ready", "ack"]) for (const i of [0, 1]) expect(cmd(i, type)).toBeTrue();
  admit(s, c, random(), c.profile, now);
  const matchId = s.active!.matchId;
  for (let seq = 0; seq < 72; seq++) {
    const i = s.table!.turn === a.seat ? 0 : 1;
    const action = seq === 0 ? dart : { ...dart, dy: -100, travel: 100 };
    expect(cmd(i, "move", { seq, action, matchId })).toBeTrue();
  }
  expect(db.standings(s).recent[0]?.playerIds).toEqual([a.id, b.id]);
  expect(db.standings(s).players[2]?.totals).toMatchObject({ wins: 0, losses: 0, draws: 0 });
  expect(
    gameScores(storage, s, { type: "gameScores", scope: "room", requestId: random() }).games[0]
      ?.wins,
  ).toEqual([1, 0, 0]);
  expect(cmd(2, "ready")).toBeFalse();
  disconnect(s, b, now);
  expect(cmd(0, "ready")).toBeFalse();
  admit(s, b, random(), b.profile, now);
  for (const i of [0, 1]) expect(cmd(i, "ready")).toBeTrue();
  expect(s.active?.playerIds).toEqual([b.id, a.id]);
  expect(cmd(0, "abandon", { matchId: s.active!.matchId })).toBeTrue();
  expect(cmd(0, "select", { game: "dart-board" })).toBeTrue();
  expect(s.participants).toEqual([a.id, b.id, c.id]);
  expect(supported(s)).toBeTrue();
});
