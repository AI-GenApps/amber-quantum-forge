import { expect, spyOn, test } from "bun:test";
import { tvFrame } from "@repo/duo-protocol/tv";
import { digest, random } from "../src/http";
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
import { now } from "./saved-fixture";
import { setup } from "./saved-runtime";

type Seen = Record<string, unknown>;
/** Every Charades view anywhere inside a message. */
function views(value: unknown, found: Seen[] = []) {
  if (value && typeof value === "object") {
    const v = value as Seen;
    if (v.game === "charades" && "phase" in v) found.push(v);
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
    if (!t || !("contest" in t) || t.state.game !== "charades") throw Error("Missing charades");
    return t.state;
  };
  const actor = () => round().seats[(round().number - 1) % round().seats.length]!;
  const member = (seat: number) => state().members.find((m) => m.seat === seat)!;
  const socketOf = (seat: number) => [...inbox].find(([, e]) => e.seat === seat)![0];
  const act = (ws: WebSocket, type: string, extra = {}) =>
    send(ws, { type, revision: state().revision, generation: state().generation, ...extra });
  const move = (seat: number, action: Record<string, unknown>) =>
    act(socketOf(seat), "move", {
      matchId: state().active?.matchId ?? "0".repeat(64),
      seq: (state().table as { seq: number }).seq,
      action: { number: round().number, ...action },
    });
  const party = () => new SavedParty(ctx, f.env);
  const expire = async () => {
    clockAt(round().deadline!);
    await party().run();
  };
  /** A closed socket hears nothing more. */
  const open = (seat: number, on: boolean) =>
    Object.assign(socketOf(seat), { readyState: on ? 1 : 3 });
  const leave = async (seat: number) => {
    open(seat, false);
    disconnect(state(), member(seat), Date.now());
    await party().run();
  };
  const back = async (seat: number) => {
    const m = member(seat);
    open(seat, true);
    admit(state(), m, m.connection, m.profile, Date.now());
    await party().run();
  };
  /** Words found nowhere else, so that a plain text search is reliable. */
  const disguise = () => {
    for (const [i, three] of round().deck.entries())
      for (const [k, card] of three.entries()) {
        card.id = `ZZID${i + 1}.${k}`;
        card.word = `ZZWORD${i + 1}.${k}`;
      }
  };
  async function start(content = "en") {
    if (!state().table) await act(host, "select", { game: "charades", content });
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
    const c = t && "contest" in t && t.state.game === "charades" ? t.state : undefined;
    for (const { seat, log, read } of inbox.values()) {
      for (const raw of log.slice(read)) {
        // Ids are never sent, neither the disguised ones nor the room's used list.
        expect(raw).not.toMatch(/ZZID|"c-[a-z]+-\d\d"|"deck"|"used"/);
        if (!c) {
          expect(raw).not.toMatch(/ZZ/);
          continue;
        }
        const word = c.deck[c.number - 1]![c.skips].word;
        const acting = seat !== null && seat === actor();
        const secret = c.phase === "ready" || c.phase === "act" || c.phase === "credit";
        const shown = c.phase === "reveal" && c.outcome !== "absent";
        // Skipped words, other turns and the result carry nothing at all.
        for (const text of raw.match(/ZZWORD\d+\.\d/g) ?? [])
          expect([text, shown || (secret && acting)]).toEqual([word, true]);
        const message = JSON.parse(raw);
        for (const view of views(message)) {
          // Messages from before everyone loaded the game still say "waiting".
          if (!secret || !acting || view.phase === "waiting") expect(view.card).toBeNull();
          else expect(view.card).toEqual({ word });
          if (!shown) expect(view.word).toBeNull();
          if (c.phase !== "reveal")
            expect([view.guesser, view.outcome, view.next]).toEqual([null, null, null]);
        }
        if (seat === null) {
          const parsed = tvFrame.parse(message);
          for (const view of views(parsed)) expect(view.card).toBeNull();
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
    actor,
    member,
    socketOf,
    act,
    move,
    party,
    expire,
    leave,
    back,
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

type Plan = "guessed" | "skipped" | "timeout" | "resumed" | "nobody" | "unpicked" | "absent";
const plans: Plan[] = ["guessed", "skipped", "timeout", "resumed", "nobody", "unpicked", "absent"];

/** Plays the current turn from its start to the next one, reading every message. */
async function play(x: Room, plan: Plan) {
  const { round, move, check, expire, sent, leave, back } = x;
  const seats = round().seats;
  const number = round().number;
  const seat = x.actor();
  const others = seats.filter((s) => s !== seat);
  const before = round().rows.map((r) => r.points);
  const step = async (action: Record<string, unknown>) => {
    await move(seat, action);
    check();
  };
  /** Refused moves are silent, whoever sends them. */
  const refused = async () => {
    const count = sent();
    for (const other of others)
      for (const action of [
        { type: "begin" },
        { type: "skip", skips: round().skips },
        { type: "got" },
        { type: "resume" },
        { type: "credit", seat },
        { type: "credit", seat: null },
        { type: "seen", round: 1 },
      ])
        await move(other, action);
    await move(seat, { type: "credit", seat });
    await move(seat, { type: "skip", skips: 1 - Math.min(1, round().skips) });
    await move(seat, { type: "begin", number: (number % 8) + 1 });
    expect(sent()).toBe(count);
  };
  expect(round().phase).toBe("ready");
  check();
  if (plan === "absent") {
    await expire();
    expect(round()).toMatchObject({ phase: "reveal", outcome: "absent" });
    check();
    await back(seat);
    check();
    await move(seat, { type: "credit", seat: others[0] });
    expect(round().guesser).toBeNull();
  } else {
    await refused();
    if (plan === "skipped") await step({ type: "skip", skips: 0 });
    await step({ type: "begin" });
    if (plan === "skipped") {
      await step({ type: "skip", skips: 1 });
      expect(round().skips).toBe(2);
    }
    await refused();
    if (plan === "timeout") await expire();
    else {
      await step({ type: "got" });
      expect(round().phase).toBe("credit");
      await refused();
      if (plan === "resumed") {
        await step({ type: "resume" });
        expect(round().phase).toBe("act");
        await step({ type: "got" });
      }
      if (plan === "unpicked") await expire();
      else await step({ type: "credit", seat: others[0] });
      if (plan === "nobody") {
        await step({ type: "credit", seat: others[1] });
        await step({ type: "credit", seat: null });
      }
    }
    expect(round().phase).toBe("reveal");
    check();
  }
  const paid = plan === "guessed" || plan === "skipped" || plan === "resumed";
  expect(round().rows.map((r) => r.points)).toEqual(before);
  // The next actor drops before an absent turn, and so never hears its word.
  if (plans[number % plans.length] === "absent" && number < round().deck.length) {
    await leave(seats[number % seats.length]!);
    check();
  }
  await expire();
  expect(round().rows.map((r) => r.points)).toEqual(
    before.map((n, i) =>
      !paid ? n : n + (seats[i] === seat ? 1 : seats[i] === others[0] ? 2 : 0),
    ),
  );
  check();
}

test.each([
  3, 4, 5,
])("%i phones and a TV play a full match and no message leaks a secret", async (players) => {
  const log: string[] = [];
  await run(
    players,
    async (x, at) => {
      const { state, db, round, check, start, host, sockets, act, send, party } = x;
      await start();
      const total = players === 3 ? 9 : players === 4 ? 8 : 10;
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
      const unseen: number[] = [];
      for (let n = 1; n <= total; n++) {
        expect(round().number).toBe(n);
        if (watcher) {
          const before = x.sent();
          await act(watcher, "move", {
            matchId: state().active!.matchId,
            seq: (state().table as { seq: number }).seq,
            action: { type: "begin", number: n },
          });
          expect(x.sent()).toBe(before);
        }
        const plan = plans[(n - 1) % plans.length]!;
        if (plan === "absent") unseen.push(n);
        await play(x, plan);
      }
      expect(round().phase).toBe("result");
      check();
      expect(unseen).toHaveLength(1);
      for (const { log: heard } of x.inbox.values())
        for (const n of unseen) expect(heard.join()).not.toContain(`ZZWORD${n}.`);
      const table = state().table!;
      expect(table.winner).toBe(round().winner);
      expect(state().phase).toBe("result");
      expect(frame(state(), db, Date.now()).last?.contest?.view).toMatchObject({
        game: "charades",
        phase: "result",
        card: null,
        word: null,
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
      expect(db.standings(state()).recent[0]).toMatchObject({ game: "charades" });
      expect(state().words?.charades?.used).toHaveLength(3 * total);
      // A rematch deals new words, and the next person opens.
      const opener = round().seats[0];
      at(Date.now() + 1000);
      if (watcher) {
        state().members = state().members.filter((m) => m.seat !== x.inbox.get(watcher!)!.seat);
        x.inbox.delete(watcher);
      }
      await start();
      expect(round().phase).toBe("ready");
      expect(round().seats[0]).not.toBe(opener);
      expect(state().words?.charades?.games).toBe(2);
      expect(new Set(state().words?.charades?.used).size).toBe(6 * total);
      check();
    },
    log,
  );
});

test("the actor dropping shortens the wait, and returning restores it once", async () => {
  await run(3, async (x, at) => {
    const { state, round, check, start, leave, back, actor } = x;
    await start();
    const seat = actor();
    const alarm = () => (state().table as { autoAt?: number }).autoAt;
    at(Date.now() + 1000);
    await leave(seat);
    expect(alarm()).toBe(Date.now() + 15000);
    expect(supported(state())).toBeTrue();
    check();
    at(Date.now() + 5000);
    await back(seat);
    expect(alarm()).toBe(Date.now() + 30000);
    check();
    await leave(seat);
    expect(alarm()).toBe(Date.now() + 30000);
    await back(seat);
    await x.move(seat, { type: "begin" });
    const end = alarm();
    // While acting the clock keeps running.
    await leave(seat);
    expect(alarm()).toBe(end);
    expect(round().phase).toBe("act");
    await back(seat);
    expect(alarm()).toBe(end);
    check();
  });
});

test("restarts, reloads, a new seat 1 and an overdue alarm keep the secret and the match", async () => {
  await run(4, async (x, at) => {
    const { state, db, round, check, expire, start, party, actor } = x;
    await start();
    await expire();
    expect(round().phase).toBe("act");
    check();
    const matchId = state().active!.matchId;
    await party().run();
    // A reload gets the card back.
    const ws = x.socketOf(actor());
    await party().message(ws, JSON.stringify({ type: "resync" }));
    const roster = x.inbox
      .get(ws)!
      .log.map((raw) => JSON.parse(raw))
      .filter((m) => m.type === "roster")
      .at(-1);
    expect(roster.table.view.card).toEqual({ word: "ZZWORD1.0" });
    check();
    // Late joiners do not reset anything.
    const late = participant(random(), 5, state().members[0]!.profile, now, random());
    state().members.push(late);
    x.listen(x.socket(late.connection), 5);
    await party().run();
    expect(state().active?.matchId).toBe(matchId);
    expect(projection(state(), late.id).table?.view).toMatchObject({ card: null });
    at(round().deadline! + 60000);
    await party().run();
    expect(round()).toMatchObject({ phase: "reveal", outcome: "missed" });
    check();
    expect(finishRoll(state(), db, Date.now())).toBeFalse();
  });
  await run(4, async (x) => {
    const { state, round, check, expire, start, party } = x;
    // Four members: the host watches and three play.
    const owner = state().members[0]!;
    const ownerSocket = x.sockets[0]!;
    await x.act(ownerSocket, "select", { game: "charades" });
    state().participants = state()
      .members.slice(1)
      .map((m) => m.id);
    for (const ws of x.sockets.slice(1)) await x.act(ws, "ready");
    await x.act(ownerSocket, "start");
    x.disguise();
    for (const ws of x.sockets.slice(1)) await x.act(ws, "ack");
    await expire();
    check();
    const first = x.actor();
    const player = state().members.find((m) => m.seat === first)!.id;
    depart(state(), owner.id);
    x.inbox.delete(ownerSocket);
    const promoted = state().members[0]!;
    expect(promoted.seat).toBe(1);
    for (const entry of x.inbox.values())
      if (entry.seat !== null && !round().seats.includes(entry.seat)) entry.seat = 1;
    expect(supported(state())).toBeTrue();
    await party().run();
    expect(round().seats).toContain(1);
    // The same person is still acting, whatever their seat is now.
    expect(state().members.find((m) => m.seat === x.actor())!.id).toBe(player);
    for (const m of state().members)
      expect(projection(state(), m.id).table?.view).toMatchObject({
        card: m.id === player ? { word: "ZZWORD1.0" } : null,
      });
    await expire();
    check();
  });
});

test("a player leaving ends the match with no result; a watcher leaving does not", async () => {
  await run(3, async (x) => {
    const { state, db, start, party, host, check } = x;
    await start();
    const late = participant(random(), 5, state().members[0]!.profile, now, random());
    state().members.push(late);
    x.socket(late.connection);
    await x.send(host, { type: "remove", id: late.id });
    expect(state().table?.game).toBe("charades");
    const player = state().members[2]!;
    check();
    await x.send(host, { type: "remove", id: player.id });
    await party().run();
    expect(state().table).toBeUndefined();
    expect(state().selected).toBeNull();
    expect(db.standings(state()).recent).toHaveLength(0);
    expect(state().words?.charades?.used).toHaveLength(27);
    check();
  });
  await run(3, async (x) => {
    const { state, db, start, act, host } = x;
    await start();
    await act(host, "abandon", { matchId: state().active!.matchId });
    expect(state().table).toBeUndefined();
    expect(db.standings(state()).recent).toHaveLength(0);
    expect(state().words?.charades?.used).toHaveLength(27);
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
    check();
    while (round().phase !== "result") {
      await expire();
      check();
    }
    expect(state().phase).toBe("result");
    for (const player of x.sockets) await act(player, "ready");
    expect(state().phase).toBe("result");
    expect(state().participants).toContain(late.id);
    expect(supported(state())).toBeTrue();
    check();
    await act(ws, "ready");
    expect(state().phase).toBe("starting");
    expect([...round().seats].sort()).toEqual([1, 2, 4, 5]);
    expect(round().deck).toHaveLength(8);
    expect(supported(state())).toBeTrue();
  });
});

test("it needs three people", async () => {
  await run(2, async (x) => {
    await x.act(x.host, "select", { game: "charades" });
    expect(x.state().selected).toBeNull();
  });
});

test("the room keeps one word language, set by the host and read at the start", async () => {
  await run(3, async (x) => {
    const { state, round, act, host, sockets, send } = x;
    const edit = (content: string) =>
      send(host, {
        type: "editRoom",
        patch: { content },
        requestId: random(),
        authorityEpoch: state().authorityEpoch,
      });
    await act(host, "select", { game: "charades", content: "es" });
    expect(state().style?.content).toBe("es");
    await act(sockets[1]!, "ready");
    await edit("pt-BR");
    expect(state().style?.content).toBe("pt-BR");
    expect(state().members.filter((m) => m.ready)).toHaveLength(1);
    for (const ws of sockets) await act(ws, "ready");
    const words = await import("../src/charades-words.json");
    const dealt = () =>
      round()
        .deck.flat()
        .map((card) => {
          const row = words.default.find((r) => r.id === card.id)!;
          return { id: card.id, word: card.word, row };
        });
    const first = dealt();
    for (const { word, row } of first) expect(word).toBe(row["pt-BR"]);
    await edit("en");
    expect(dealt()).toEqual(first);
    for (const ws of sockets) await act(ws, "ack");
    await act(host, "abandon", { matchId: state().active!.matchId });
    await act(host, "select", { game: "charades", content: "es" });
    for (const ws of sockets) await act(ws, "ready");
    for (const { id, word, row } of dealt()) {
      expect(word).toBe(row.en);
      expect(first.map((c) => c.id)).not.toContain(id);
    }
  });
});

test("the TV refuses the card and anything early", async () => {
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
      { word: "x" },
      { guesser: 1 },
      { outcome: "missed" },
      { next: 1 },
      { rows: (view.rows as { seat: number }[]).map((r) => ({ ...r, gain: 1 })) },
      { deck: [] },
    ])
      expect(accepts(patch)).toBeFalse();
  });
});
