import { expect, test } from "bun:test";
import { savedSupport } from "@repo/duo-protocol/saved-party";
import type { Env } from "../src/http";
import { digest, random } from "../src/http";
import { info } from "../src/saved-delivery";
import { SavedParty } from "../src/saved-party";
import type { Saved } from "../src/saved-state";
import { fixture } from "./saved-fixture";

function setup(snakes = false) {
  const { s, begin, storage, sql, db, a, b } = fixture(snakes ? "snakes-ladders" : "tic-tac-toe");
  const matchId = begin();
  sql.run("UPDATE saved_meta SET played=?", [s.lastPlayedAt]);
  let value = s,
    alarm = 0;
  const keys: string[] = [];
  const sockets: WebSocket[] = [];
  const socket = (connection: string) => {
    let meta = { connection, until: 0, start: Date.now(), count: 0 };
    const ws = {
      readyState: 1,
      deserializeAttachment: () => meta,
      serializeAttachment: (next: typeof meta) => {
        meta = next;
      },
      send: () => {},
      close: () => {},
    } as unknown as WebSocket;
    sockets.push(ws);
    return ws;
  };
  const host = socket(a.connection),
    guest = socket(b.connection);
  const ctx = {
    id: "room",
    getWebSockets: () => sockets,
    storage: {
      sql: storage,
      kv: {
        get: () => structuredClone(value),
        put: (_: string, v: Saved) => {
          value = structuredClone(v);
        },
        delete: () => {},
        list: () => [["savedParty", value]],
      },
      transactionSync: (f: () => unknown) => sql.transaction(f)(),
      getAlarm: async () => alarm,
      setAlarm: async (at: number) => {
        alarm = at;
      },
      deleteAlarm: async () => {
        alarm = 0;
      },
    },
  } as unknown as DurableObjectState;
  const gate = Promise.withResolvers<void>();
  const entered = Promise.withResolvers<void>();
  const env = {
    BUDGET: {
      limit: async ({ key }: { key: string }) => {
        keys.push(key);
        entered.resolve();
        await gate.promise;
        return { success: true };
      },
    },
  } as unknown as Env;
  const party = new SavedParty(ctx, env);
  const send = (ws: WebSocket, c: unknown) => party.message(ws, JSON.stringify(c));
  const finish = { type: "finish", game: s.selected, matchId, winnerId: a.id };
  return {
    a,
    s,
    db,
    ctx,
    host,
    guest,
    socket,
    send,
    gate,
    entered,
    keys,
    finish,
    party,
    alarm: () => alarm,
    state: () => value,
  };
}
test("a later reset cannot overtake two reports blocked on budgets", async () => {
  const { host, guest, send, gate, entered, s, finish, db, state } = setup();
  const first = send(host, finish);
  await entered.promise;
  const jobs = [
    first,
    send(guest, finish),
    send(host, { type: "reset", revision: s.revision, generation: s.generation }),
  ];
  gate.resolve();
  await Promise.all(jobs);
  expect(db.standings(state()).headToHead?.wins).toEqual([1, 0]);
});
test("a later lock supersedes an in-flight rotation", async () => {
  const { host, send, state } = setup();
  await Promise.all([send(host, { type: "rotate" }), send(host, { type: "lock" })]);
  expect(state().inviteUntil).toBe(0);
});
test("only admitted members spend member then shared budgets", async () => {
  const { host, socket, send, gate, keys, finish, a } = setup();
  gate.resolve();
  const history = { type: "history", scope: "room", requestId: random() };
  for (const c of [history, finish]) {
    const stranger = socket(random());
    await send(stranger, c);
  }
  expect(keys).toEqual([]);
  await send(host, history);
  await send(host, finish);
  expect(keys).toEqual([
    `party:history:room:${a.id}`,
    "party:history:room",
    `party:finish:room:${a.id}`,
    "party:finish:room",
  ]);
});
test("failed delivery cannot strand schedules or prevent other members receiving state", async () => {
  const { party, host, guest, alarm, s } = setup();
  let delivered = 0;
  host.send = () => {
    throw Error("broken socket");
  };
  guest.send = () => {
    delivered++;
  };
  await party.run(() => "write");
  expect(alarm()).toBe(s.inviteUntil);
  expect(delivered).toBe(2);
});
test("transient alarm failures back off and repair the schedule", async () => {
  const { party, ctx, alarm, s } = setup();
  const set = ctx.storage.setAlarm;
  let attempts = 0;
  ctx.storage.setAlarm = async (at) => {
    if (!attempts++) throw Error("alarm failure");
    await set(at);
  };
  await party.run();
  expect(alarm()).toBeGreaterThan(Date.now());
  expect(alarm()).toBeLessThanOrEqual(Date.now() + 60000);
  await party.run();
  expect(alarm()).toBe(s.inviteUntil);
});
test("an admitted member cannot drain the shared budget before the other vote", async () => {
  const { host, guest, send, gate, keys, finish, db, state } = setup();
  gate.resolve();
  for (let i = 0; i < 20; i++) await send(host, finish);
  expect(keys.filter((k) => k === "party:finish:room").length).toBeLessThan(20);
  await send(guest, finish);
  expect(db.standings(state()).headToHead?.wins).toEqual([1, 0]);
});
test("rapid Snakes progress does not exhaust command capacity or rebroadcast every vote", async () => {
  const { host, guest, send, finish, state } = setup(true);
  let closes = 0,
    frames = 0;
  host.close = guest.close = () => {
    closes++;
  };
  host.send = guest.send = () => {
    frames++;
  };
  for (let move = 1; move <= 100; move++) {
    const command = { type: "progress", matchId: finish.matchId, move };
    await send(host, command);
    await send(guest, command);
  }
  expect(closes).toBe(0);
  expect(state().active?.progress).toBe(100);
  expect(frames).toBe(0);
});
test("an authenticated finish survives disconnect and a stuck limiter", async () => {
  const { host, guest, send, finish, state, db } = setup();
  const first = send(host, finish);
  Object.assign(host, { readyState: 3 });
  Object.assign(guest, { readyState: 3 });
  await Promise.all([first, send(guest, finish)]);
  expect(db.standings(state()).headToHead?.wins).toEqual([1, 0]);
}, 1000);
test("limiter rejection cannot lose eligible votes", async () => {
  const { host, guest, send, finish, state, db, gate, entered } = setup();
  const first = send(host, finish);
  await entered.promise;
  gate.reject(Error("limiter offline"));
  await Promise.all([first, send(guest, finish)]);
  expect(db.standings(state()).headToHead?.wins).toEqual([1, 0]);
});
test("two busy members cannot consume a third phone's authentication window", async () => {
  const { host, guest, socket, party, s, send, finish, state, db, ctx } = setup();
  const invite = random();
  s.invite = await digest(invite);
  ctx.storage.sql.exec("INSERT INTO invitations VALUES(?)", s.invite);
  const pending = socket(random());
  let close = 0;
  pending.close = (code) => {
    close = code ?? 0;
  };
  const start = Date.now();
  const jobs = [host, guest].flatMap((ws) => [
    ...Array.from({ length: 12 }, () =>
      send(ws, { type: "history", scope: "room", requestId: random() }),
    ),
    send(ws, finish),
  ]);
  pending.serializeAttachment({ ...info(pending), until: start + 5000 });
  await party.run();
  await send(pending, {
    type: "auth",
    ...savedSupport,
    profile: s.members[0]?.profile,
    secret: random(),
    invite,
  });
  const delay = Date.now() - start;
  console.log("Admission delay (ms)", delay);
  await Promise.all(jobs);
  expect(delay).toBeLessThan(500);
  expect(close).toBe(0);
  expect(state().pending).toHaveLength(1);
  expect(db.standings(state()).headToHead?.wins).toEqual([1, 0]);
}, 10000);
test("a thirteenth score read is refused without interrupting an opted-in match", async () => {
  const { host, send, gate, state } = setup();
  gate.resolve();
  host.serializeAttachment({ ...info(host), tools: true });
  const closed: number[] = [];
  const messages: string[] = [];
  host.close = (code) => closed.push(code ?? 0);
  host.send = (raw) => messages.push(JSON.parse(String(raw)).type);
  for (let i = 0; i < 13; i++)
    await send(host, {
      type: i % 2 ? "history" : "gameScores",
      scope: "room",
      requestId: random(),
    });
  expect(closed).toEqual([]);
  expect(messages.at(-1)).toBe("readLimited");
  const { revision, generation } = state();
  await send(host, { type: "pause", revision, generation });
  expect(state().phase).toBe("paused");
});
test("older clients retain their original read limit and opted-in floods still close", async () => {
  for (const tools of [false, true]) {
    const { host, send, gate } = setup();
    gate.resolve();
    host.serializeAttachment({ ...info(host), tools });
    const closes: number[] = [];
    host.close = (code) => closes.push(code ?? 0);
    for (let i = 0; i < (tools ? 61 : 13); i++)
      await send(host, { type: "history", scope: "room", requestId: random() });
    expect(closes).toEqual([tools ? 4003 : 4013]);
  }
});
