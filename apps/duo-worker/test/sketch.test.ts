import { expect, spyOn, test } from "bun:test";
import { inkFrame } from "@repo/duo-protocol/saved-party";
import { tvFrame } from "@repo/duo-protocol/tv";
import { createRng } from "@web-games/kit/rng";
import { applyInk, clear, drawer, newSketch, undo } from "@web-games/two-player-core/room";
import { gameScores } from "../src/game-scores";
import { random } from "../src/http";
import { finishRoll } from "../src/saved-game";
import { SavedParty } from "../src/saved-party";
import {
  clearGame,
  depart,
  disconnect,
  participant,
  projection,
  supported,
} from "../src/saved-state";
import bank from "../src/sketch-words.generated.json";
import { frame } from "../src/tv-view";
import { fixture, now } from "./saved-fixture";
import { setup } from "./saved-runtime";

test("300 distinct words, one of each level per choice and no repeats until exhaustion", () => {
  const entries = bank.flat();
  expect(bank.map((g) => g.length)).toEqual([100, 100, 100]);
  expect(new Set(entries.map((x) => x.split("|")[0])).size).toBe(300);
  expect(entries.every((x) => /^[a-z ]{1,18}$/.test(x.split("|")[0]!))).toBeTrue();
  const used: string[] = [];
  for (let i = 0; i < 20; i++) {
    const c = newSketch([1, 2, 3, 4, 5], createRng(i), bank, used);
    expect(new Set(used).size).toBe(((i % 10) + 1) * 30);
    for (const group of c.deck)
      expect(bank.every((g) => group.some((x) => g.includes(x.names.join("|"))))).toBeTrue();
  }
});
test("two cannot start, departure of a watching owner remaps the drawer, seated exit cancels", () => {
  const { s, a, b, cmd, db } = fixture();
  clearGame(s);
  expect(cmd(0, "select", { game: "sketch-guess" })).toBeFalse();
  disconnect(s, a, now);
  for (const seat of [5, 3])
    s.members.push(participant(random(), seat, a.profile, now + 2, random()));
  s.members.sort((x, y) => x.seat - y.seat);
  s.sketch = { games: 1, used: [] };
  expect(cmd(0, "select", { game: "sketch-guess" })).toBeTrue();
  for (const type of ["ready", "ack"]) for (const i of [1, 2, 3]) expect(cmd(i, type)).toBeTrue();
  finishRoll(s, db, now + 10);
  depart(s, a.id);
  expect(s.ownerId).toBe(b.id);
  expect(projection(s, b.id).table?.view).toMatchObject({ drawer: 1, choices: expect.any(Array) });
  expect(supported(s)).toBeTrue();
  depart(s, b.id);
  expect(s.table).toBeUndefined();
  expect(db.standings(s).recent).toHaveLength(0);
});
async function run(
  count: number,
  fn: (x: Awaited<ReturnType<typeof room>>, at: (n: number) => void) => Promise<void>,
) {
  const clock = spyOn(Date, "now").mockReturnValue(now + 100);
  try {
    await fn(await room(count), (n) => clock.mockReturnValue(n));
  } finally {
    clock.mockRestore();
  }
}
async function room(count: number) {
  const f = setup();
  const { ctx, state, host, guest, socket, send, a } = f;
  const s = state();
  clearGame(s);
  const peers = [host, guest];
  for (const seat of [2, 3, 5].slice(0, count - 2)) {
    const p = participant(random(), seat, a.profile, now, random());
    s.members.push(p);
    peers.push(socket(p.connection));
  }
  s.members.sort((x, y) => x.seat - y.seat);
  const tv = socket(random());
  s.tv = { id: random(), hash: random(), by: a.id };
  tv.serializeAttachment({ ...tv.deserializeAttachment(), viewer: s.tv.id });
  const out = [...peers, tv].map((ws) => {
    const messages: string[] = [];
    ws.send = (raw) => messages.push(String(raw));
    return messages;
  });
  const act = (ws: WebSocket, type: string, extra = {}) =>
    send(ws, { type, revision: state().revision, generation: state().generation, ...extra });
  await act(host, "select", { game: "sketch-guess" });
  for (const type of ["ready", "ack"]) for (const ws of peers) await act(ws, type);
  const matchId = state().active!.matchId;
  const sketch = (ws: WebSocket, action: unknown, round = 1) =>
    send(ws, { type: "sketch", matchId, round, action });
  const current = () => {
    const t = state().table;
    if (!t || !("contest" in t) || t.state.game !== "sketch-guess") throw Error("Missing sketch");
    return t.state;
  };
  const restart = () => new SavedParty(ctx, f.env);
  return { ...f, current, out, peers, tv, sketch, restart, act };
}
test("private word, choices, close feedback and guesses never reach other phones, spectator or TV", async () => {
  await run(
    3,
    async ({ state, db, current, sketch, host, guest, out, peers, socket, party }, at) => {
      const s = state();
      const late = participant(random(), 5, s.members[0]!.profile, now, random());
      s.members.push(late);
      const watcher = socket(late.connection);
      const messages: string[] = [];
      watcher.send = (raw) => messages.push(String(raw));
      out.push(messages);
      const check = () => {
        const c = current();
        const tv = frame(state(), db, Date.now());
        const view = tv.contest!.view;
        expect(view).toMatchObject({
          word: null,
          choices: [],
          mask: expect.stringMatching(/^[ _]*$/),
        });
        expect(
          tvFrame.safeParse({ ...tv, contest: { seq: 0, view: { ...view, word: "private" } } })
            .success,
        ).toBeFalse();
        for (const m of state().members)
          if (m.seat !== drawer(c)) expect(projection(state(), m.id).table?.view).toEqual(view);
      };
      check();
      const opts = current().deck[0]!;
      const pick = 0;
      opts[pick] = { names: ["cricket bat"], hints: [2, 4] };
      const word = opts[pick]!.names[0]!;
      await sketch(host, { pick });
      check();
      await sketch(guest, { guess: word + "x" });
      expect(out[1]?.join("")).toContain('"feedback":"close"');
      at(now + 500);
      await sketch(guest, { guess: "hiddenWrongGuess" });
      await sketch(watcher, { guess: word });
      await sketch(peers[2]!, { ops: [-1, 42], base: 0 });
      await sketch(host, { ops: [-1, 123], base: 0 });
      await party.message(watcher, "ink");
      at(now + 900);
      await sketch(guest, { guess: word });
      expect(current().rows.filter((r) => r.solved)).toHaveLength(1);
      check();
      for (const [i, frames] of out.entries()) {
        for (const raw of frames) {
          const msg = JSON.parse(raw);
          expect(raw).not.toContain("hiddenWrongGuess");
          if (i !== 1) expect(raw).not.toContain('"feedback":"close"');
          if (msg.type === "ink") expect(inkFrame.parse(msg).ops).not.toContain(42);
          if (i !== 0)
            for (const card of opts) expect(raw).not.toContain(JSON.stringify(card.names[0]));
        }
      }
    },
  );
});
test("restart through pick, draw, reveal and next turn, gap repair and idempotent undo", async () => {
  await run(3, async ({ sketch, host, current, restart, out, alarm, ctx }, at) => {
    const sync = async () => {
      await restart().message(host, "ink");
      return inkFrame.parse(JSON.parse(out[0]!.at(-1)!));
    };
    await restart().run();
    expect(current().phase).toBe("pick");
    at(alarm());
    await restart().run();
    expect(current().phase).toBe("draw");
    for (const base of [0, 0, 3]) await sketch(host, { base, ops: [-1, 55] });
    expect(await sync()).toMatchObject({ seq: 1, ops: [-1, 55] });
    await sketch(host, { base: 1, ops: [56, -2, 77] });
    await sketch(host, { base: 2, ops: [undo, clear, undo] });
    await sketch(host, { base: 2, ops: [undo] });
    expect(await sync()).toMatchObject({ seq: 3, ops: [-1, 55, 56] });
    at(current().deadline);
    await restart().run();
    expect(current().phase).toBe("reveal");
    expect((await sync()).ops).toEqual([-1, 55, 56]);
    at(alarm());
    await restart().run();
    expect(current().phase).toBe("pick");
    expect(ctx.storage.sql.exec("SELECT * FROM ink").toArray()).toHaveLength(0);
  });
});
test("60 second continuous drawing with five phones and a TV", async () => {
  await run(5, async ({ host, sketch, out, ctx, state, current, restart }, at) => {
    current().deck[0]![0] = { names: ["cricket bat"], hints: [2, 4] };
    await sketch(host, { pick: 0 });
    for (const a of out) a.length = 0;
    const put = spyOn(ctx.storage.kv, "put");
    let input = 0;
    const start = Date.now();
    const expected: number[] = [];
    for (let base = 0; base < 240; base++) {
      at(start + base * 250);
      const ops = Array.from({ length: 10 }, (_, i) => ((base * 10 + i) * 7919) % 1048576);
      if (!base) ops.unshift(-1);
      expected.push(...ops);
      input += JSON.stringify({
        type: "sketch",
        matchId: state().active!.matchId,
        round: 1,
        action: { ops, base },
      }).length;
      await sketch(host, { ops, base });
    }
    const rows = ctx.storage.sql.exec<{ ops: string }>("SELECT ops FROM ink").toArray();
    expect(rows).toHaveLength(240);
    expect(put.mock.calls.length).toBeLessThanOrEqual(2);
    const sizes = out.flat().map((x) => new TextEncoder().encode(x).length);
    expect(Math.max(...sizes)).toBeLessThan(50000);
    for (const frames of out) {
      const deltas = frames.map((x) => JSON.parse(x)).filter((x) => x.type === "ink");
      expect(deltas).toHaveLength(240);
      expect(deltas.reduce((ops, x) => applyInk(ops, x.ops), [])).toEqual(expected);
    }
    await restart().message(host, "ink");
    const snapshot = out[0]!.at(-1)!;
    expect(inkFrame.parse(JSON.parse(snapshot)).ops).toEqual(expected);
    console.log(
      "Sketch traffic",
      JSON.stringify({
        input,
        output: sizes.reduce((a, b) => a + b),
        peak: Math.max(...sizes),
        deltaPeak: Math.max(
          ...out
            .flat()
            .filter((x) => JSON.parse(x).type === "ink" && !JSON.parse(x).snapshot)
            .map((x) => x.length),
        ),
        snapshot: snapshot.length,
        rows: rows.length,
        payload: rows.reduce((n, r) => n + r.ops.length, 0),
        roomWrites: put.mock.calls.length,
      }),
    );
    at(current().deadline);
    await restart().run();
    expect(current().phase).toBe("reveal");
  });
});

test("winner reaches By game and the TV retains all seats after the result", async () => {
  await run(3, async ({ host, sketch, state, ctx, db, restart, current, peers, act }, at) => {
    for (let round = 1; round <= 6; round++) {
      const c = current();
      const artist = peers[[0, 2, 1][(round - 1) % 3]!]!;
      await sketch(artist, { pick: 0 }, round);
      if (artist !== host) await sketch(host, { guess: c.deck[round - 1]![0]!.names[0] }, round);
      at(current().deadline);
      await restart().run();
      expect(current().phase).toBe("reveal");
      at(current().deadline);
      await restart().run();
    }
    expect(current().winner).toBe(1);
    expect(frame(state(), db, Date.now()).last?.contest?.view).toMatchObject({
      phase: "result",
      choices: [],
      winner: 1,
    });
    expect(frame(state(), db, Date.now() + 21000)).toMatchObject({
      players: [1, 2, 4],
      waiting: [],
      game: "sketch-guess",
    });
    expect(
      gameScores(ctx.storage.sql, state(), {
        type: "gameScores",
        scope: "room",
        requestId: random(),
      }).games[0],
    ).toMatchObject({ game: "sketch-guess", wins: [1, 0, 0] });
    for (const ws of peers) await act(ws, "ready");
    expect(drawer(current())).toBe(2);
    expect(new Set(state().sketch?.used).size).toBe(36);
  });
});
test("abandon discards ink before another game can start", async () => {
  await run(3, async ({ host, sketch, ctx, state, act }) => {
    await sketch(host, { pick: 0 });
    await sketch(host, { base: 0, ops: [-1, 123] });
    const count = () => ctx.storage.sql.exec("SELECT * FROM ink").toArray().length;
    expect(count()).toBe(1);
    await act(host, "abandon", { matchId: state().active!.matchId });
    expect(count()).toBe(0);
    expect(state().table).toBeUndefined();
  });
});
