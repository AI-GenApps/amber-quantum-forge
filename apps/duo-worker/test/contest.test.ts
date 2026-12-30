import { expect, spyOn, test } from "bun:test";
import { turnContests as contests } from "@repo/duo-protocol/games";
import { move } from "@repo/duo-protocol/table";
import { tvFrame } from "@repo/duo-protocol/tv";
import { ludoMoves } from "@web-games/two-player-core/room";
import { gameScores } from "../src/game-scores";
import { random } from "../src/http";
import { finishRoll } from "../src/saved-game";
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
  const action =
    game === "ludo" || game === "dice-sheet"
      ? { type: "roll" }
      : game === "dart-board"
        ? dart
        : bowl;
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
    for (let i = 0; s.table?.turn && i < (game === "ludo" ? 5000 : 200); i++) {
      const t = s.table;
      if (!("contest" in t)) throw Error();
      const v = t.state;
      if (finishRoll(s, db, now + 800)) continue;
      const index = s.members.findIndex((p) => p.seat === t.turn);
      const action =
        v.game === "ludo"
          ? v.pending
            ? { type: "piece", piece: ludoMoves(v)[0] }
            : { type: "roll" }
          : v.game === "dice-sheet"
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
    if (game === "ludo") expect(s.table!.seats).toContain(winner!);
    else if (game !== "dice-sheet") expect(winner).toBe(1);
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
    expect(frame(s, db, now + 21000)).toMatchObject({ game, players: [1, 4, 5], waiting: [] });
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

test("Ludo follows the line, rejects unplayable pieces and excludes the watcher", () => {
  const { s, cmd, a, db } = fixture();
  clearGame(s);
  for (const n of [2, 3, 5]) s.members.push(participant(random(), n, a.profile, now, random()));
  const ids = s.members.map((p) => p.id);
  expect(cmd(0, "pickPlayers", { players: [ids[4], ids[3]] })).toBeTrue();
  expect(cmd(0, "select", { game: "ludo" })).toBeTrue();
  for (const type of ["ready", "ack"])
    for (const i of [4, 3, 0, 1]) expect(cmd(i, type)).toBeTrue();
  const t = s.table;
  if (!t || !("contest" in t) || t.state.game !== "ludo") throw Error("Missing Ludo table");
  expect(t.seats).toEqual([5, 3, 1, 4]);
  expect(frame(s, db, now).waiting).toEqual([2]);
  const matchId = s.active!.matchId;
  const play = (i: number, piece: number) =>
    cmd(i, "move", { action: { type: "piece", piece }, seq: 0, matchId });
  t.state.pending = true;
  t.state.last = { seat: 5, die: 1, from: -1, piece: null, captured: [], triple: false };
  t.state.rows[0]!.pieces = [2, 2, -1, 57];
  expect(play(2, 0)).toBeFalse();
  expect(play(4, 2)).toBeFalse();
  expect(play(4, 3)).toBeFalse();
  expect(play(4, 1)).toBeTrue();
  expect(t.state.rows[0]!.pieces).toEqual([2, 3, -1, 57]);
  expect(play(4, 1)).toBeFalse();
  for (const piece of [-1, 4, 0.5, "0", null])
    expect(
      move.safeParse({
        type: "move",
        revision: 1,
        generation: 1,
        seq: 0,
        action: { type: "piece", piece },
      }).success,
    ).toBeFalse();
});

test("watching owner leaves during a forced move and the successor keeps their pieces", () => {
  const { s, a, b, cmd, db } = fixture();
  clearGame(s);
  for (const n of [2, 3, 5]) s.members.push(participant(random(), n, a.profile, now + 1, random()));
  s.line = [b.id, ...s.members.slice(2).map((p) => p.id), a.id];
  s.members.sort((x, y) => x.seat - y.seat);
  expect(cmd(0, "select", { game: "ludo" })).toBeTrue();
  for (const type of ["ready", "ack"])
    for (const i of [1, 2, 3, 4]) expect(cmd(i, type)).toBeTrue();
  const t = s.table;
  if (!t || !("contest" in t) || t.state.game !== "ludo") throw Error("Missing Ludo table");
  t.state.rows[0]!.pieces = [9, 57, 57, 57];
  expect(
    cmd(3, "move", { action: { type: "roll" }, matchId: s.active!.matchId, seq: 0 }),
  ).toBeTrue();
  expect(finishRoll(s, db, now + 799)).toBeFalse();
  expect(supported(s)).toBeTrue();
  depart(s, a.id);
  expect(s.ownerId).toBe(b.id);
  expect(supported(s)).toBeTrue();
  expect(t.state.last?.seat).toBe(1);
  expect(finishRoll(s, db, now + 800)).toBeTrue();
  expect(t.state.rows[0]!.pieces[0]).toBe(9 + t.state.last!.die);
  expect(finishRoll(s, db, now + 900)).toBeFalse();
  expect(supported(s)).toBeTrue();
});

for (const op of [undefined, "silent", "feed"] as const)
  test("a due Ludo move commits and broadcasts once on " + (op ?? "read"), async () => {
    const { state, ctx, env, host, guest, send, alarm } = setup();
    clearGame(state());
    const clock = spyOn(Date, "now").mockReturnValue(now + 100);
    try {
      const act = (ws: WebSocket, type: string, extra = {}) => {
        const { revision, generation } = state();
        return send(ws, { type, revision, generation, ...extra });
      };
      await act(host, "select", { game: "ludo" });
      for (const type of ["ready", "ack"]) for (const ws of [host, guest]) await act(ws, type);
      const t = state().table;
      if (!t || !("contest" in t) || t.state.game !== "ludo") throw Error("Missing Ludo");
      t.state.rows[0]!.pieces = [9, 57, 57, 57];
      await act(guest, "move", {
        action: { type: "roll" },
        matchId: state().active!.matchId,
        seq: 0,
      });
      expect(alarm()).toBe(now + 900);
      const frames: number[] = [];
      host.send = (raw) => {
        const msg = JSON.parse(String(raw));
        if (msg.type === "roster") frames.push(msg.table.seq);
      };
      clock.mockReturnValue(now + 900);
      await new SavedParty(ctx, env).run(() => op);
      await new SavedParty(ctx, env).run();
      expect(state().table?.seq).toBe(2);
      expect(frames).toEqual([2]);
      expect(alarm()).toBe(state().inviteUntil);
    } finally {
      clock.mockRestore();
    }
  });
