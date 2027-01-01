import { expect, spyOn, test } from "bun:test";
import { tvFrame } from "@repo/duo-protocol/tv";
import { digest, random } from "../src/http";
import { finishRoll } from "../src/saved-game";
import { SavedParty } from "../src/saved-party";
import { clearGame, depart, participant, projection, supported } from "../src/saved-state";
import { frame } from "../src/tv-view";
import { now } from "./saved-fixture";
import { setup } from "./saved-runtime";

type Seen = Record<string, unknown>;
/** Every Impostor view anywhere inside a message. */
function views(value: unknown, found: Seen[] = []) {
  if (value && typeof value === "object") {
    const v = value as Seen;
    if (v.game === "impostor" && "phase" in v) found.push(v);
    else for (const inner of Object.values(v)) views(inner, found);
  }
  return found;
}

async function room(players: number, clockAt: (n: number) => void) {
  const f = setup();
  f.gate.resolve();
  const { ctx, state, host, guest, socket, send, a, db } = f;
  const s = state();
  clearGame(s);
  const peers = [host, guest];
  for (const seat of [2, 3, 5].slice(0, players - 2)) {
    const p = participant(random(), seat, a.profile, now, random());
    s.members.push(p);
    peers.push(socket(p.connection));
  }
  s.members.sort((x, y) => x.seat - y.seat);
  // Sockets in seat order, so that peers[i] belongs to s.members[i].
  const attached = () => [host, guest, ...peers.slice(2)];
  const sockets = s.members.map(
    (m) => attached().find((ws) => ws.deserializeAttachment().connection === m.connection)!,
  );
  const tv = socket(random());
  s.tv = { id: random(), hash: random(), by: a.id };
  tv.serializeAttachment({ ...tv.deserializeAttachment(), viewer: s.tv.id });
  const inbox = new Map<WebSocket, { seat: number | null; log: string[]; read: number }>();
  const listen = (ws: WebSocket, seat: number | null) => {
    const entry = { seat, log: [] as string[], read: 0 };
    ws.send = (raw) => entry.log.push(String(raw));
    inbox.set(ws, entry);
  };
  for (const [i, ws] of sockets.entries()) listen(ws, s.members[i]!.seat);
  listen(tv, null);

  const round = () => {
    const t = state().table;
    if (!t || !("contest" in t) || t.state.game !== "impostor") throw Error("Missing impostor");
    return t.state;
  };
  const impostor = () => round().seats[round().deck[round().round - 1]!.impostor]!;
  const socketOf = (seat: number) => [...inbox].find(([, e]) => e.seat === seat)![0];
  const act = (ws: WebSocket, type: string, extra = {}) =>
    send(ws, { type, revision: state().revision, generation: state().generation, ...extra });
  const move = (seat: number, action: Record<string, unknown>) =>
    act(socketOf(seat), "move", {
      matchId: state().active?.matchId ?? "0".repeat(64),
      seq: (state().table as { seq: number }).seq,
      action: { round: round().round, ...action },
    });
  const party = () => new SavedParty(ctx, f.env);
  const expire = async () => {
    clockAt(round().deadline!);
    await party().run();
  };
  /** Words found nowhere else, so that a plain text search is reliable. */
  const disguise = () => {
    for (const [i, card] of round().deck.entries()) {
      card.id = "ZZID" + (i + 1);
      card.word = "ZZWORD" + (i + 1);
      card.options = [1, 2, 3, 4, 5].map((n) => "ZZOPT" + (i + 1) + "-" + n);
      card.options.splice(i, 0, card.word);
    }
  };
  async function start(content = "en") {
    if (!state().table) await act(host, "select", { game: "impostor", content });
    for (const [i, ws] of sockets.entries()) {
      await act(ws, "ready");
      if (i < sockets.length - 1) check();
    }
    disguise();
    for (const ws of sockets) await act(ws, "ack");
  }

  /** Reads everything sent since the last call, against what is true now. */
  function check() {
    const t = state().table;
    const c = t && "contest" in t && t.state.game === "impostor" ? t.state : undefined;
    for (const { seat, log, read } of inbox.values()) {
      for (const raw of log.slice(read)) {
        // Ids are never sent, neither the disguised ones nor the room's used list.
        expect(raw).not.toMatch(/ZZID|"i-[a-z]+-\d\d"|"deck"|"used"/);
        if (!c) {
          expect(raw).not.toMatch(/ZZ/);
          continue;
        }
        const player = seat !== null && c.seats.includes(seat);
        const secret = c.deck[c.round - 1]!;
        const guilty = player && seat === c.seats[secret.impostor];
        const shown = c.phase === "reveal" || c.phase === "result";
        const told = shown || c.phase === "guess";
        const allowed = new Set<string>();
        if (shown) allowed.add(secret.word);
        else if (guilty && c.phase === "guess") for (const o of secret.options) allowed.add(o);
        else if (!guilty && player && ["look", "clues", "vote"].includes(c.phase))
          allowed.add(secret.word);
        for (const text of raw.match(/ZZ(WORD|OPT)[\d-]+/g) ?? [])
          expect([...allowed]).toContain(text);
        const message = JSON.parse(raw);
        for (const view of views(message)) {
          expect(view.impostor).toBe(told ? c.seats[secret.impostor]! : null);
          const card = view.card as { word: string | null } | null;
          if (!player || told || c.phase === "waiting") expect(card).toBeNull();
          if (card) expect(card.word === null).toBe(guilty);
          if (!guilty) expect(view.options).toEqual([]);
          if (!shown) expect([view.word, view.outcome]).toEqual([null, null]);
        }
        if (seat === null) {
          const parsed = tvFrame.parse(message);
          for (const view of views(parsed)) {
            expect([view.card, view.mine, view.options]).toEqual([null, null, []]);
          }
        }
      }
    }
    for (const entry of inbox.values()) entry.read = entry.log.length;
  }
  const sent = () => [...inbox.values()].reduce((n, e) => n + e.log.length, 0);
  return {
    ...f,
    sockets,
    tv,
    inbox,
    listen,
    round,
    impostor,
    socketOf,
    act,
    move,
    party,
    expire,
    start,
    disguise,
    check,
    sent,
    db,
  };
}
type Room = Awaited<ReturnType<typeof room>>;

async function run(
  players: number,
  fn: (x: Room, at: (n: number) => void) => Promise<void>,
  log?: string[],
) {
  const clock = spyOn(Date, "now").mockReturnValue(now + 100);
  const output = (["log", "error", "warn", "info", "debug"] as const).map((name) =>
    spyOn(console, name).mockImplementation((...args: unknown[]) => {
      log?.push(args.map(String).join(" "));
    }),
  );
  try {
    const at = (n: number) => clock.mockReturnValue(n);
    await fn(await room(players, at), at);
  } finally {
    clock.mockRestore();
    for (const spy of output) spy.mockRestore();
  }
}

type Plan = "wrong" | "right" | "escape" | "silence" | "timeout";
/** Plays the current round from the look phase to its reveal, reading every message. */
async function play(x: Room, plan: Plan) {
  const { round, move, check, expire } = x;
  expect(round().phase).toBe("look");
  check();
  const seats = round().seats;
  const n = round().round;
  for (const seat of seats) {
    await move(seat, { type: "seen" });
    check();
  }
  for (let step = 0; step < 2 * seats.length; step++) {
    const speaker = seats[(round().first + step) % seats.length]!;
    await move(speaker, { type: "said", step });
    check();
  }
  expect(round().phase).toBe("vote");
  const guilty = x.impostor();
  const innocent = seats.filter((s) => s !== guilty);
  if (plan === "silence") await expire();
  else
    for (const [i, seat] of seats.entries()) {
      const target =
        plan === "escape"
          ? seats[(i + 1) % seats.length]!
          : seat === guilty
            ? innocent[0]!
            : guilty;
      await move(seat, { type: "vote", seat: target });
      check();
    }
  if (plan === "wrong" || plan === "right" || plan === "timeout") {
    expect(round().phase).toBe("guess");
    const card = round().deck[n - 1]!;
    // Refused moves are silent, whoever sends them.
    const before = x.sent();
    for (const seat of seats) {
      await move(seat, { type: "vote", seat: guilty });
      await move(seat, { type: "seen" });
      if (seat !== guilty) await move(seat, { type: "name", option: 0 });
    }
    expect(x.sent()).toBe(before);
    if (plan === "timeout") await expire();
    else
      await move(guilty, {
        type: "name",
        option: card.options.findIndex((o) => (o === card.word) === (plan === "right")),
      });
  }
  expect(round()).toMatchObject({
    phase: "reveal",
    outcome: {
      wrong: "missed",
      right: "named",
      escape: "escaped",
      silence: "void",
      timeout: "missed",
    }[plan],
  });
  check();
}
const plans: Plan[] = ["wrong", "right", "escape", "silence", "timeout"];

test.each([
  3, 4, 5,
])("%i phones and a TV play a full match and no message leaks a secret", async (players) => {
  const log: string[] = [];
  await run(
    players,
    async (x, at) => {
      const { state, db, round, check, expire, start, host, sockets, act, send, party } = x;
      await start();
      const total = players === 5 ? 5 : 4;
      // With three or four players somebody else joins late and watches.
      let watcher: WebSocket | undefined;
      if (players < 5) {
        const late = participant(
          random(),
          [2, 3, 5][players - 2]!,
          state().members[0]!.profile,
          now,
          random(),
        );
        state().members.push(late);
        state().members.sort((a, b) => a.seat - b.seat);
        watcher = x.socket(late.connection);
        x.listen(watcher, late.seat);
      }
      for (let n = 1; n <= total; n++) {
        expect(round().round).toBe(n);
        if (watcher) {
          const before = x.sent();
          await act(watcher, "move", {
            matchId: state().active!.matchId,
            seq: (state().table as { seq: number }).seq,
            action: { type: "seen", round: n },
          });
          expect(x.sent()).toBe(before);
        }
        await play(x, plans[n - 1]!);
        await expire();
      }
      expect(round().phase).toBe("result");
      check();
      const table = state().table!;
      expect(table.winner).toBe(round().winner);
      expect(state().phase).toBe("result");
      expect(frame(state(), db, Date.now()).last?.contest?.view).toMatchObject({
        game: "impostor",
        phase: "result",
        card: null,
        options: [],
      });
      // Standings, history, scores by game and the summary carry no word.
      for (const ws of sockets) {
        await send(ws, { type: "resync" });
        await send(ws, { type: "history", requestId: random(), scope: "room" });
        await send(ws, { type: "gameScores", requestId: random(), scope: "room" });
      }
      check();
      const secret = random();
      state().members[0]!.hash = await digest(secret);
      const response = await party().fetch(
        new Request("https://room/summary", {
          method: "POST",
          headers: { Authorization: "Bearer " + secret },
          body: "{}",
        }),
      );
      expect(response.status).toBe(200);
      const history = [...x.inbox.get(host)!.log].filter((raw) => raw.includes("historyPage"));
      expect(history.length).toBeGreaterThan(0);
      for (const text of [
        await response.text(),
        ...history,
        JSON.stringify(db.standings(state())),
        JSON.stringify(state().finished ?? null),
        ...log,
      ])
        expect(text).not.toContain("ZZ");
      expect(db.standings(state()).recent[0]).toMatchObject({ game: "impostor" });
      expect(state().words?.impostor?.used).toHaveLength(total);
      // A rematch deals new words, and the next person opens.
      const opener = round().seats[0];
      at(Date.now() + 1000);
      if (watcher) {
        state().members = state().members.filter((m) => m.seat !== x.inbox.get(watcher!)!.seat);
        x.inbox.delete(watcher);
      }
      await start();
      expect(round().phase).toBe("look");
      expect(round().seats[0]).not.toBe(opener);
      expect(state().words?.impostor?.games).toBe(2);
      expect(new Set(state().words?.impostor?.used).size).toBe(2 * total);
      check();
    },
    log,
  );
});

test("restarts, reloads, a new seat 1 and an overdue alarm keep the secret and the match", async () => {
  await run(4, async (x, at) => {
    const { state, db, round, check, expire, start, move, party, act } = x;
    // The owner watches, so removing it moves a player to seat 1 in the middle of a round.
    const owner = state().members[0]!;
    await start();
    await expire();
    expect(round().phase).toBe("clues");
    check();
    const matchId = state().active!.matchId;
    await party().run();
    // A reload gets the card back.
    const other = round().seats.find((s) => s !== x.impostor() && s !== owner.seat)!;
    const ws = x.socketOf(other);
    await party().message(ws, JSON.stringify({ type: "resync" }));
    const roster = x.inbox
      .get(ws)!
      .log.map((raw) => JSON.parse(raw))
      .filter((m) => m.type === "roster")
      .at(-1);
    expect(roster.table.view.card).toEqual({ word: "ZZWORD1" });
    check();
    // Late joiners do not reset anything.
    const late = participant(random(), 5, owner.profile, now, random());
    state().members.push(late);
    x.listen(x.socket(late.connection), 5);
    await party().run();
    expect(state().active?.matchId).toBe(matchId);
    expect(projection(state(), late.id).table?.view).toMatchObject({ card: null });
    at(round().deadline! + 60000);
    await party().run();
    expect(round().phase).toBe("clues");
    expect(round().step).toBe(1);
    check();
    expect(finishRoll(state(), db, Date.now())).toBeFalse();
    await move(round().seats[(round().first + round().step) % 4]!, { type: "said", step: 1 });
    check();
  });
  await run(4, async (x) => {
    const { state, round, check, expire, start, party } = x;
    // Four members: the host watches and three play.
    const owner = state().members[0]!;
    const ownerSocket = x.sockets[0]!;
    await x.act(ownerSocket, "select", { game: "impostor" });
    state().participants = state()
      .members.slice(1)
      .map((m) => m.id);
    for (const ws of x.sockets.slice(1)) await x.act(ws, "ready");
    await x.act(ownerSocket, "start");
    x.disguise();
    for (const ws of x.sockets.slice(1)) await x.act(ws, "ack");
    await expire();
    await expire();
    check();
    const before = { ...round().deck[0]! };
    const roles = round().seats.map((_, i) => i === before.impostor);
    depart(state(), owner.id);
    x.inbox.delete(ownerSocket);
    const promoted = state().members[0]!;
    expect(promoted.seat).toBe(1);
    for (const entry of x.inbox.values())
      if (entry.seat !== null && !round().seats.includes(entry.seat)) entry.seat = 1;
    expect(supported(state())).toBeTrue();
    await party().run();
    expect(round().seats).toContain(1);
    expect(round().seats.map((_, i) => i === round().deck[0]!.impostor)).toEqual(roles);
    for (const m of state().members)
      expect(projection(state(), m.id).table?.view).toMatchObject({
        card: { word: m.seat === x.impostor() ? null : "ZZWORD1" },
      });
    await expire();
    check();
  });
});

test("a player leaving ends the match with no result; a watcher leaving does not", async () => {
  await run(3, async (x) => {
    const { state, db, start, act, party, host, check } = x;
    await start();
    const late = participant(random(), 5, state().members[0]!.profile, now, random());
    state().members.push(late);
    x.socket(late.connection);
    await x.send(host, { type: "remove", id: late.id });
    expect(state().table?.game).toBe("impostor");
    const player = state().members[2]!;
    check();
    await x.send(host, { type: "remove", id: player.id });
    await party().run();
    expect(state().table).toBeUndefined();
    expect(state().selected).toBeNull();
    expect(db.standings(state()).recent).toHaveLength(0);
    expect(state().words?.impostor?.used).toHaveLength(4);
    check();
  });
  await run(3, async (x) => {
    const { state, db, start, act, host } = x;
    await start();
    await act(host, "abandon", { matchId: state().active!.matchId });
    expect(state().table).toBeUndefined();
    expect(db.standings(state()).recent).toHaveLength(0);
    expect(state().words?.impostor?.used).toHaveLength(4);
  });
});

test("whoever joins during a match is dealt into the replay", async () => {
  await run(3, async (x) => {
    const { state, round, check, expire, start, act } = x;
    await start();
    const late = participant(random(), 5, state().members[0]!.profile, now, random());
    state().members.push(late);
    const ws = x.socket(late.connection);
    x.listen(ws, late.seat);
    for (let n = 1; n <= 4; n++) {
      await play(x, "silence");
      await expire();
    }
    expect(state().phase).toBe("result");
    for (const player of x.sockets) await act(player, "ready");
    // The others wait for the newcomer, who now has a Ready button of their own.
    expect(state().phase).toBe("result");
    expect(state().participants).toContain(late.id);
    expect(supported(state())).toBeTrue();
    check();
    await act(ws, "ready");
    expect(state().phase).toBe("starting");
    expect([...round().seats].sort()).toEqual([1, 2, 4, 5]);
    expect(supported(state())).toBeTrue();
  });
});

test("it needs three people", async () => {
  await run(2, async (x) => {
    await x.act(x.host, "select", { game: "impostor" });
    expect(x.state().selected).toBeNull();
  });
});

test("the room keeps one word language, set by the host and read at the start", async () => {
  await run(3, async (x) => {
    const { state, round, act, host, sockets, send } = x;
    const edit = (ws: WebSocket, content: string) =>
      send(ws, {
        type: "editRoom",
        patch: { content },
        requestId: random(),
        authorityEpoch: state().authorityEpoch,
      });
    const guest = sockets.find((ws) => ws !== host)!;
    await act(guest, "suggest", { game: "impostor", content: "pt-BR" });
    expect(state().style?.content).toBeUndefined();
    await act(host, "select", { game: "impostor", content: "es" });
    expect(state().style?.content).toBe("es");
    await act(sockets[1]!, "ready");
    await edit(guest, "pt-BR");
    expect(state().style?.content).toBe("es");
    await edit(host, "pt-BR");
    expect(state().style?.content).toBe("pt-BR");
    // Changing the language keeps everyone's Ready.
    expect(state().members.filter((m) => m.ready)).toHaveLength(1);
    for (const ws of sockets) await act(ws, "ready");
    const words = await import("../src/impostor-words.json");
    const dealt = () =>
      round().deck.map((card) => {
        const row = words.default.find((r) => r.id === card.id)!;
        return { id: card.id, word: card.word, row };
      });
    const first = dealt();
    for (const { word, row } of first) expect(word).toBe(row["pt-BR"]);
    await edit(host, "en");
    expect(dealt()).toEqual(first);
    for (const ws of sockets) await act(ws, "ack");
    await act(host, "abandon", { matchId: state().active!.matchId });
    // A later selection by another language keeps the room's; no idea comes back.
    await act(host, "select", { game: "impostor", content: "es" });
    for (const ws of sockets) await act(ws, "ready");
    for (const { id, word, row } of dealt()) {
      expect(word).toBe(row.en);
      expect(first.map((c) => c.id)).not.toContain(id);
    }
    await act(host, "abandon", { matchId: state().active!.matchId });
    await act(host, "select", { game: "quiz-night", content: "es" });
    expect(state().style?.content).toBe("en");
  });
});

test("the TV refuses private fields and early answers", async () => {
  await run(3, async (x) => {
    const { state, db, start, expire } = x;
    await start();
    await expire();
    const tv = frame(state(), db, Date.now());
    const view = tv.contest!.view;
    const accepts = (patch: Record<string, unknown>) =>
      tvFrame.safeParse({ ...tv, contest: { seq: 1, view: { ...view, ...patch } } }).success;
    expect(accepts({})).toBeTrue();
    for (const patch of [
      { card: { word: "x" } },
      { card: { word: null } },
      { options: ["a", "b", "c", "d", "e", "f"] },
      { mine: 1 },
      { word: "x" },
      { impostor: 1 },
      { outcome: "escaped" },
      { rows: (view.rows as { seat: number }[]).map((r) => ({ ...r, vote: 1 })) },
      { deck: [] },
    ])
      expect(accepts(patch)).toBeFalse();
  });
});
