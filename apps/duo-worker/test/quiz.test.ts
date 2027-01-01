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
  const f = fixture("quiz-night");
  const { s, a, cmd, db } = f;
  clearGame(s);
  const c = participant(random(), 5, a.profile, now + 1, random());
  s.members.push(c);
  const spectator = watchingOwner ? a : c;
  disconnect(s, spectator, now);
  expect(cmd(0, "select", { game: "quiz-night" })).toBeTrue();
  for (const type of ["ready", "ack"])
    for (const i of watchingOwner ? [1, 2] : [0, 1]) expect(cmd(i, type)).toBeTrue();
  const t = s.table;
  if (!t || !("contest" in t) || t.state.game !== "quiz-night") throw Error("Missing quiz");
  const state = t.state;
  const matchId = s.active!.matchId;
  const tick = (at: number) => finishRoll(s, db, at);
  let at = now;
  tick(at);
  const draw = () => {
    at = t.autoAt!;
    expect(tick(at)).toBeTrue();
  };
  const send = (i: number, choice: number, seq = t.seq, time = at, question = state.question) =>
    cmd(i, "move", { action: { type: "answer", question, choice }, matchId, seq }, time);
  admit(s, spectator, random(), a.profile, now);
  return { ...f, t, state, c, tick, draw, send };
}

import bank from "../src/questions.generated.json";

test("reviewed bank contains 30 complete games", () => {
  expect(new Set(bank.map((q) => q.id)).size).toBe(300);
  expect(new Set(bank.map((q) => q.q)).size).toBe(300);
  for (const category of ["world", "science", "screen", "sport", "life", "history"]) {
    expect(
      [1, 2, 3].map(
        (level) => bank.filter((q) => q.category === category && q.level === level).length,
      ),
    ).toEqual([20, 20, 10]);
  }
  for (const q of bank) {
    expect(q.q.length).toBeWithin(1, 90);
    expect(q.options.length).toBe(4);
    expect(new Set(q.options).size).toBe(4);
    expect(q.options.every((o) => o.trim() && o.length <= 28)).toBeTrue();
    expect(Number.isInteger(q.answer) && q.answer >= 0 && q.answer <= 3).toBeTrue();
  }
});
test("all phone, spectator, live and recent TV frames expose only permitted fields", () => {
  const { s, t, db, state, draw, send, tick, storage } = room();
  function check() {
    const tv = frame(s, db, t.autoAt ? t.autoAt - 1 : now + 230000);
    const live = tv.contest ?? tv.last?.contest;
    const { phase, question } = state;
    const card = state.deck[question - 1]!;
    const show = phase === "reveal" || phase === "result";
    const publicView = {
      game: "quiz-night" as const,
      seats: [1, 4],
      turn: null,
      attempt: 0,
      order: state.order,
      winner: state.winner,
      phase,
      question,
      category: card.category,
      duration: state.duration,
      remaining: expect.any(Number),
      mine: null,
      q: phase === "ready" ? null : card.q,
      options: phase === "ready" ? [] : card.options,
      answer: show ? card.answer : null,
      rows: state.rows.map((r) => ({
        seat: r.seat,
        points: r.points,
        answered: r.choice !== null,
        choice: show ? r.choice : null,
        gain: show ? r.gain : 0,
      })),
    };
    expect(live?.view).toEqual(publicView);
    expect(
      tvFrame.safeParse({ ...tv, contest: { seq: t.seq, view: { ...live?.view, mine: 0 } } })
        .success,
    ).toBeFalse();
    for (const m of s.members) {
      const phone = projection(s, m.id);
      expect(phone.table?.view).toEqual({
        ...publicView,
        mine: state.rows.find((r) => r.seat === m.seat)?.choice ?? null,
      });
      expect(phone.finalTable).toBeUndefined();
      expect(phone.screen).toBeUndefined();
      for (const q of state.deck.slice(question))
        expect(JSON.stringify([phone, tv])).not.toContain(q.q);
    }
    expect(supported(structuredClone(s))).toBeTrue();
  }
  for (const card of state.deck) {
    check();
    draw();
    check();
    const seq = t.seq;
    expect(send(2, 0)).toBeFalse();
    expect(send(0, card.answer, seq)).toBeTrue();
    expect(send(0, (card.answer + 1) % 4, seq)).toBeFalse();
    check();
    expect(send(1, card.answer, seq, t.autoAt!)).toBeFalse();
    expect(send(1, card.answer, seq, t.autoAt! - 1, state.question - 1 || 2)).toBeFalse();
    expect(send(1, (card.answer + 1) % 4, seq)).toBeTrue();
    expect(tick(t.autoAt! - 15000)).toBeTrue();
    expect(state.phase).toBe("reveal");
    expect(send(1, 0)).toBeFalse();
    check();
    draw();
  }
  expect(t.winner).toBe(1);
  expect(state.rows.map((r) => r.points)).toEqual([10000, 0]);
  expect(frame(s, db, now + 80001).last?.contest?.view).toMatchObject({
    phase: "result",
    mine: null,
  });
  expect(frame(s, db, now + 500000)).toMatchObject({
    game: "quiz-night",
    players: [1, 4],
    waiting: [5],
  });
  expect(
    gameScores(storage, s, { type: "gameScores", scope: "room", requestId: random() }).games[0]
      ?.wins,
  ).toEqual([1, 0, 0]);
});
test("a draw settles after ten reveals, rematch remembers used questions", () => {
  const { s, db, draw, cmd } = room();
  for (let i = 0; i < 30; i++) draw();
  expect(s.phase).toBe("result");
  expect(db.standings(s).players[0]?.totals.draws).toBe(1);
  for (const i of [0, 1]) expect(cmd(i, "ready", {}, now + 231000)).toBeTrue();
  // The one who watched is dealt into the replay, so it waits for them too.
  expect(s.phase).toBe("result");
  expect(cmd(2, "ready", {}, now + 231000)).toBeTrue();
  expect(s.table?.seats).toContain(5);
  expect(new Set(s.quizUsed).size).toBe(20);
});
test("offline seats hold the next opening, a watcher cannot restart it and exit cancels", () => {
  const { s, a, b, t, tick, db } = room();
  disconnect(s, a, now + 200);
  disconnect(s, b, now + 300);
  tick(now + 300);
  expect(t.autoAt).toBeUndefined();
  admit(s, b, random(), b.profile, now + 5000);
  tick(now + 5000);
  expect(t.autoAt).toBe(now + 8000);
  depart(s, a.id);
  expect(s.ownerId).toBe(b.id);
  expect(s.table).toBeUndefined();
  expect(db.standings(s).recent).toHaveLength(0);
});
test("watching owner promotion and reconnection preserve private choice", () => {
  const { s, a, b, state, draw, send } = room(true);
  draw();
  expect(send(1, 2)).toBeTrue();
  disconnect(s, b, now + 3100);
  admit(s, b, random(), b.profile, now + 3200);
  depart(s, a.id);
  expect(s.ownerId).toBe(b.id);
  expect(state.rows[0]?.seat).toBe(1);
  expect(projection(s, b.id).table?.view).toMatchObject({ mine: 2 });
  expect(supported(s)).toBeTrue();
});
test("restart in every phase preserves the deadline, deck and locked answer", async () => {
  const { ctx, env, state, host, guest, alarm, send } = setup();
  clearGame(state());
  const clock = spyOn(Date, "now").mockReturnValue(now + 100);
  try {
    const act = (ws: WebSocket, type: string, extra = {}) => {
      const { revision, generation } = state();
      return send(ws, { type, revision, generation, ...extra });
    };
    await act(host, "select", { game: "quiz-night" });
    for (const type of ["ready", "ack"]) for (const ws of [host, guest]) await act(ws, type);
    const t = state().table;
    if (!t || !("contest" in t) || t.state.game !== "quiz-night") throw Error("Missing quiz");
    expect(alarm()).toBe(now + 3100);
    for (const phase of ["ready", "open", "reveal", "ready"]) {
      if (phase === "open")
        await act(host, "move", {
          matchId: state().active?.matchId,
          seq: state().table?.seq,
          action: { type: "answer", question: 1, choice: 3 },
        });
      const before = state().table;
      const due = alarm();
      await new SavedParty(ctx, env).run();
      expect(state().table).toEqual(before);
      expect(state().table?.state).toMatchObject({ phase, deck: t.state.deck });
      expect(alarm()).toBe(due);
      clock.mockReturnValue(due);
      await new SavedParty(ctx, env).run();
    }
    const messages: string[] = [];
    guest.send = (raw) => messages.push(String(raw));
    await act(guest, "move", {
      matchId: state().active?.matchId,
      seq: t.seq,
      action: { type: "answer", question: 1, choice: 2 },
    });
    expect(messages.map((x) => JSON.parse(x))).toContainEqual({
      type: "answerClosed",
      question: 1,
    });
  } finally {
    clock.mockRestore();
  }
});

import { authenticate, manage } from "../src/saved-members";

test("the host can admit a new watcher mid-question without resetting answers or time", () => {
  const { s, a, draw, send, t } = room();
  draw();
  expect(send(0, 2)).toBeTrue();
  const before = structuredClone(t);
  const invite = random();
  manage(s, { type: "rotate" }, invite, now + 3100);
  const p = authenticate(s, random(), a.profile, random(), invite, now + 3200);
  if (typeof p === "number" || !("code" in p)) throw Error("Missing request");
  expect(p.waiting).toBeFalse();
  expect(manage(s, { type: "approve", id: p.id }, "", now + 3300)).toBeTrue();
  expect(s.phase).toBe("playing");
  expect(s.table).toEqual(before);
  expect(projection(s, p.id).table?.view).toMatchObject({ mine: null, answer: null });
  expect(
    send(
      s.members.findIndex((m) => m.id === p.id),
      0,
    ),
  ).toBeFalse();
  expect(supported(s)).toBeTrue();
});
