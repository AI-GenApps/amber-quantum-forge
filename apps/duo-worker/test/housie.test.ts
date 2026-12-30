import { expect, spyOn, test } from "bun:test";
import { tvFrame } from "@repo/duo-protocol/tv";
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

function room(watchingOwner = false) {
  const f = fixture("housie");
  const { s, a, cmd, db } = f;
  clearGame(s);
  const c = participant(random(), 5, a.profile, now + 1, random());
  s.members.push(c);
  const spectator = watchingOwner ? a : c;
  disconnect(s, spectator, now);
  expect(cmd(0, "select", { game: "housie" })).toBeTrue();
  for (const type of ["ready", "ack"])
    for (const i of watchingOwner ? [1, 2] : [0, 1]) expect(cmd(i, type)).toBeTrue();
  const t = s.table;
  if (!t || !("contest" in t) || t.state.game !== "housie") throw Error("Missing Housie");
  const state = t.state;
  const matchId = s.active!.matchId;
  const tick = (at: number) => finishRoll(s, db, at);
  let at = now;
  tick(at);
  const draw = () => {
    at = t.autoAt!;
    expect(tick(at)).toBeTrue();
  };
  const send = (i: number, prize: number, seq = t.seq, time = at) =>
    cmd(i, "move", { action: { type: "claim", prize }, matchId, seq }, time);
  admit(s, spectator, random(), a.profile, now);
  return { ...f, t, state, c, tick, draw, send };
}
test("every frame through 90 calls and timeout shows only public calls and the recipient ticket", () => {
  const { s, t, state, draw, db } = room();
  const order = [...state.deck].reverse();
  for (let i = 0; i <= 91; i++) {
    const { game, seats, turn, winner, attempt, rows, prizes, ended } = state;
    const view = {
      game,
      seats,
      turn,
      winner,
      attempt,
      order: state.order,
      rows,
      prizes,
      calls: order.slice(0, i),
      ended,
      ticket: null,
    };
    const tv = frame(s, db, now + 468000);
    expect((tv.contest ?? tv.last?.contest)?.view).toEqual(view);
    expect(
      tvFrame.safeParse({ ...tv, contest: { seq: i, view: { ...view, ticket: state.tickets[0] } } })
        .success,
    ).toBeFalse();
    for (const [j, m] of s.members.entries()) {
      const phone = projection(s, m.id);
      expect(phone.table?.view).toEqual({ ...view, ticket: state.tickets[j] ?? null });
      expect(phone.finalTable).toBeUndefined();
      expect(phone.screen).toBeUndefined();
    }
    expect(supported(structuredClone(s))).toBeTrue();
    if (i < 91) draw();
  }
  expect(t.autoAt).toBeUndefined();
  expect(s.phase).toBe("result");
  expect(t.winner).toBeNull();
  expect(db.standings(s).players[0]?.totals.draws).toBe(1);
});
test("stale simultaneous claims survive a call, award once, ignore duplicates and credit By game", () => {
  const { s, state, draw, send, t, db, storage } = room();
  expect(send(0, 0)).toBeFalse();
  expect(t.seq).toBe(0);
  while (state.rows.some((r) => r.hits < 5)) draw();
  const seq = t.seq;
  draw();
  expect(send(2, 0, seq)).toBeFalse();
  expect(send(1, 0, t.seq + 1)).toBeFalse();
  expect(send(1, 0, seq)).toBeTrue();
  expect(send(1, 0, seq)).toBeFalse();
  expect(send(0, 0, seq)).toBeFalse();
  while (state.deck.length) draw();
  expect(send(0, 1, seq)).toBeTrue();
  expect(send(1, 4, seq)).toBeTrue();
  expect(send(0, 4, seq)).toBeFalse();
  expect(t.winner).toBe(4);
  expect(state.rows.map((r) => r.points)).toEqual([1, 4]);
  expect(t.autoAt).toBeUndefined();
  expect(supported(s)).toBeTrue();
  expect(
    gameScores(storage, s, { type: "gameScores", scope: "room", requestId: random() }).games[0]
      ?.wins,
  ).toEqual([0, 1, 0]);
  expect(frame(s, db, now + 500000)).toMatchObject({
    game: "housie",
    players: [1, 4],
    waiting: [5],
  });
  expect(db.standings(s).recent).toHaveLength(1);
});
test("final call allows exactly 20 seconds, then points settle without Full House", () => {
  const { state, t, draw, tick, send } = room();
  while (state.deck.length) draw();
  expect(t.autoAt).toBe(now + 3000 + 89 * 5000 + 20000);
  expect(tick(t.autoAt! - 1)).toBeFalse();
  expect(send(0, 1, t.seq, t.autoAt! - 1)).toBeTrue();
  expect(send(1, 4, t.seq, t.autoAt!)).toBeFalse();
  draw();
  expect(t.winner).toBe(1);
});
test("calls wait for a seated phone, resume and stop after participant exit", () => {
  const { s, a, b, t, tick, db } = room();
  expect(t.autoAt).toBe(now + 3000);
  expect(tick(now + 2999)).toBeFalse();
  disconnect(s, a, now + 3000);
  expect(tick(now + 3000)).toBeTrue();
  expect(t.autoAt).toBe(now + 8000);
  disconnect(s, b, now + 4000);
  tick(now + 4000);
  expect(t.autoAt).toBeUndefined();
  expect(tick(now + 15000)).toBeFalse();
  admit(s, b, random(), b.profile, now + 16000);
  tick(now + 16000);
  expect(t.autoAt).toBe(now + 21000);
  expect(tick(now + 21000)).toBeTrue();
  expect(t.seq).toBe(2);
  depart(s, a.id);
  expect(s.ownerId).toBe(b.id);
  expect(s.table).toBeUndefined();
  expect(tick(now + 30000)).toBeFalse();
  expect(db.standings(s).recent).toHaveLength(0);
});
test("watching owner promotion keeps the new owner's points and ticket", () => {
  const { s, a, b, state, draw, send } = room(true);
  while (state.rows[0]!.hits < 5) draw();
  expect(send(1, 0)).toBeTrue();
  depart(s, a.id);
  expect(s.ownerId).toBe(b.id);
  expect(state.prizes[0]).toBe(1);
  expect(projection(s, b.id).table?.view).toMatchObject({ ticket: state.tickets[0] });
  expect(supported(s)).toBeTrue();
});
test("restarting the Worker restores the same private draw and advances once per alarm", async () => {
  const { ctx, env, state, host, guest, alarm, send } = setup();
  clearGame(state());
  const clock = spyOn(Date, "now").mockReturnValue(now + 100);
  try {
    const act = (ws: WebSocket, type: string, extra = {}) => {
      const { revision, generation } = state();
      return send(ws, { type, revision, generation, ...extra });
    };
    await act(host, "select", { game: "housie" });
    for (const type of ["ready", "ack"]) for (const ws of [host, guest]) await act(ws, type);
    const t = state().table;
    if (!t || !("contest" in t) || t.state.game !== "housie") throw Error("Missing Housie");
    expect(alarm()).toBe(now + 3100);
    clock.mockReturnValue(now + 2100);
    await send(guest, { type: "profile", profile: state().members[1]!.profile });
    await send(host, { type: "resync" });
    expect(alarm()).toBe(now + 3100);
    clock.mockReturnValue(alarm());
    await new SavedParty(ctx, env).run();
    await new SavedParty(ctx, env).run();
    expect(state().table?.state).toMatchObject({
      calls: [t.state.deck.at(-1)],
      tickets: t.state.tickets,
      deck: t.state.deck.slice(0, -1),
    });
    expect(alarm()).toBe(now + 8100);
  } finally {
    clock.mockRestore();
  }
});

test("runtime bindings alone cannot speed up the draw even with local ICE", () => {
  const { s, db, t } = room();
  const env = { ...setup().env, ICE: "local", HOUSIE_TEST_MS: "250" };
  finishRoll(s, db, now + 3000, env);
  expect(t.autoAt).toBe(now + 8000);
});
