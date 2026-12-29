import { expect, test } from "bun:test";
import { savedSupport } from "@repo/duo-protocol/saved-party";
import { digest, random } from "../src/http";
import { info } from "../src/saved-delivery";
import { setup } from "./saved-runtime";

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
  expect(delivered).toBe(3);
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
test("pre-release sockets are rejected immediately and command floods still close", async () => {
  for (const modern of [false, true]) {
    const { host, send, gate } = setup();
    gate.resolve();
    host.serializeAttachment({ ...info(host), modern });
    const closes: number[] = [];
    host.close = (code) => closes.push(code ?? 0);
    for (let i = 0; i < (modern ? 61 : 1); i++)
      await send(host, { type: "history", scope: "room", requestId: random() });
    expect(closes).toEqual([4003]);
  }
});
test("an aborted match gets a private terminal answer after reload", async () => {
  const { host, guest, send, gate, finish, s } = setup();
  gate.resolve();
  await send(host, { type: "abort", revision: s.revision, generation: s.generation });
  const replies: unknown[] = [];
  host.send = (raw) => {
    replies.push(JSON.parse(String(raw)));
  };
  const broadcasts: unknown[] = [];
  guest.send = (raw) => {
    broadcasts.push(raw);
  };
  await send(host, finish);
  expect(broadcasts).toEqual([]);
  expect(replies).toEqual([{ type: "receipt", matchId: finish.matchId, status: "unconfirmed" }]);
});
test("a missed pending receipt can be confirmed after ordinary reset", async () => {
  const { host, guest, send, gate, finish, state, db } = setup();
  gate.resolve();
  await send(host, finish);
  await send(host, { type: "reset", revision: state().revision, generation: state().generation });
  expect(state().selected).toBeNull();
  await send(guest, finish);
  expect(db.standings(state()).headToHead?.wins).toEqual([1, 0]);
});
for (const type of ["deleteRoom", "leaveRoom"])
  test("new admission fences queued " + type, async () => {
    const { a, host, send, socket, state, db, gate, finish, guest } = setup();
    gate.resolve();
    const secret = random();
    a.hash = await digest(secret);
    await send(host, finish);
    await send(guest, finish);
    const requestId = random(),
      revision = state().revision;
    await send(host, {
      type: "prepareExit",
      action: type,
      revision,
      requestId,
      successorId: state().members[1]?.id,
    });
    const permit = state().members[0]?.exit?.permit;
    expect(permit).toBeTruthy();
    const stale = { type, revision, requestId, permit };
    const replacement = socket(random());
    replacement.serializeAttachment({ ...info(replacement), until: Date.now() + 5000 });
    await send(replacement, { type: "auth", ...savedSupport, profile: a.profile, secret });
    expect(state().members[0]?.connection).toBe(info(replacement).connection);
    await send(host, stale);
    expect(state().members).toHaveLength(2);
    expect(db.standings(state()).headToHead?.wins).toEqual([1, 0]);
  });
