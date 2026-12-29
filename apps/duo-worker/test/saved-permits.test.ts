import { expect, spyOn, test } from "bun:test";
import { savedSupport } from "@repo/duo-protocol/saved-party";
import { digest, random } from "../src/http";
import { info } from "../src/saved-delivery";
import { SavedParty } from "../src/saved-party";
import { clearGame, participant, successor } from "../src/saved-state";
import { setup } from "./saved-runtime";

async function prepare(x: ReturnType<typeof setup>) {
  const requestId = random(),
    revision = x.state().revision;
  await x.send(x.host, {
    type: "prepareExit",
    action: "leaveRoom",
    revision,
    requestId,
    successorId: successor(x.state())?.id ?? null,
  });
  const permit = x.state().members[0]?.exit?.permit;
  expect(permit).toBeTruthy();
  return { type: "leaveRoom", permit, revision, requestId };
}
test("a permit expires behind an unfinished budget check", async () => {
  const x = setup(),
    c = await prepare(x);
  const first = x.send(x.host, { ...x.finish, matchId: random() });
  await x.entered.promise;
  const queued = x.send(x.host, c);
  const now = spyOn(Date, "now").mockReturnValue(Date.now() + 9000);
  try {
    x.gate.resolve();
    await Promise.all([first, queued]);
    expect(x.state().members).toHaveLength(2);
    expect(x.state().members[0]?.exit).toBeUndefined();
  } finally {
    now.mockRestore();
  }
});
test("a Durable Object restart preserves one valid permit", async () => {
  const x = setup(),
    c = await prepare(x);
  await new SavedParty(x.ctx, x.env).message(x.host, JSON.stringify(c));
  expect(x.state().members).toHaveLength(1);
  expect(x.state().ownerId).toBe(x.s.members[1]!.id);
});
test("the successor cannot change between confirmation and delivery", async () => {
  const x = setup();
  clearGame(x.s);
  x.s.members[1]!.awaitingRoster = true;
  const later = participant(random(), 5, x.a.profile, Date.now() + 1, random());
  later.awaitingRoster = true;
  x.s.members.push(later);
  const peer = x.socket(later.connection);
  const c = await prepare(x);
  await x.send(peer, { type: "resync" });
  const clock = spyOn(Date, "now").mockReturnValue(Date.now() + 15001);
  try {
    await x.party.run();
  } finally {
    clock.mockRestore();
  }
  expect(successor(x.state())?.id).toBe(later.id);
  await x.send(x.host, c);
  expect(x.state().ownerId).toBe(x.a.id);
  expect(x.state().members[0]?.exit).toBeUndefined();
});
test("Stay in a second tab revokes the first tab's permit even after reconnect and restart", async () => {
  const x = setup(),
    secret = random();
  x.a.hash = await digest(secret);
  const c = await prepare(x);
  for (const resumePermit of [undefined, c.permit]) {
    const ws = x.socket(random());
    ws.serializeAttachment({ ...info(ws), until: Date.now() + 5000 });
    await x.send(ws, { type: "auth", ...savedSupport, profile: x.a.profile, secret, resumePermit });
    expect(x.state().members[0]?.connection).toBe(info(ws).connection);
    expect(x.state().members[0]?.exit).toBeUndefined();
    await new SavedParty(x.ctx, x.env).message(ws, JSON.stringify(c));
    expect(x.state().ownerId).toBe(x.a.id);
  }
});
for (const version of ["party-2", "party-3"])
  test(version + " cannot open a saved socket", async () => {
    const x = setup();
    expect(
      (await x.party.fetch(new Request("https://example.org/signal?version=" + version))).status,
    ).toBe(409);
  });
test("a mistaken game or winner cannot terminate a valid pending vote", async () => {
  const x = setup();
  x.gate.resolve();
  await x.send(x.host, x.finish);
  const replies: string[] = [];
  x.guest.send = (raw) => {
    replies.push(JSON.parse(String(raw)).type);
  };
  await x.send(x.guest, { ...x.finish, game: "chess" });
  await x.send(x.guest, { ...x.finish, winnerId: random() });
  expect(replies).not.toContain("receipt");
  await x.send(x.guest, x.finish);
  expect(x.db.standings(x.state()).headToHead?.wins).toEqual([1, 0]);
});
test("excess finish retries leave the game socket available", async () => {
  const x = setup();
  x.gate.resolve();
  let closes = 0,
    retries = 0;
  x.host.close = () => {
    closes++;
  };
  x.host.send = (raw) => {
    if (JSON.parse(String(raw)).type === "retryFinish") retries++;
  };
  for (let i = 0; i < 70; i++) await x.send(x.host, { ...x.finish, matchId: random() });
  await x.send(x.host, { type: "resync" });
  expect(retries).toBeGreaterThan(0);
  expect(closes).toBe(0);
});
test("without an established successor the permit explicitly closes the room", async () => {
  const x = setup();
  x.s.members[1]!.awaitingRoster = true;
  const events: string[] = [];
  x.host.send = (raw) => {
    const e = JSON.parse(String(raw));
    if (e.closes) events.push(e.type);
  };
  const c = await prepare(x);
  expect(events).toEqual(["exitPermit"]);
  await x.send(x.host, c);
  expect(
    x.ctx.storage.sql.exec("SELECT name FROM sqlite_master WHERE name='results'").toArray(),
  ).toEqual([]);
});
test("temporary storage never earns ownership and acknowledgement requires 15 continuous seconds", async () => {
  for (const temporary of [true, false]) {
    const x = setup();
    x.s.members[1]!.awaitingRoster = true;
    x.s.members[1]!.temporary = temporary;
    const clock = spyOn(Date, "now"),
      start = Date.now();
    try {
      clock.mockReturnValue(start);
      await x.send(x.guest, { type: "resync" });
      clock.mockReturnValue(start + 14999);
      await x.party.run();
      expect(successor(x.state())).toBeUndefined();
      clock.mockReturnValue(start + 15000);
      await x.party.run();
      expect(!!successor(x.state())).toBe(!temporary);
    } finally {
      clock.mockRestore();
    }
  }
});
test("a guest becoming established on reconnect can still use their own leave permit", async () => {
  const x = setup(),
    secret = random();
  clearGame(x.s);
  const guest = x.s.members[1]!;
  guest.hash = await digest(secret);
  guest.awaitingRoster = true;
  const requestId = random(),
    revision = x.s.revision;
  await x.send(x.guest, {
    type: "prepareExit",
    action: "leaveRoom",
    revision,
    requestId,
    successorId: null,
  });
  const permit = x.state().members[1]?.exit?.permit;
  expect(permit).toBeTruthy();
  const ws = x.socket(random());
  ws.serializeAttachment({ ...info(ws), until: Date.now() + 5000 });
  await x.send(ws, {
    type: "auth",
    ...savedSupport,
    profile: guest.profile,
    secret,
    resumePermit: permit,
  });
  expect(successor(x.state())?.id).toBe(guest.id);
  await x.send(ws, { type: "leaveRoom", permit, requestId, revision });
  expect(x.state().members.map((m) => m.id)).toEqual([x.a.id]);
});
test("an acknowledged guest qualifies before disconnect even if the alarm never ran", async () => {
  const x = setup(),
    start = Date.now(),
    clock = spyOn(Date, "now").mockReturnValue(start);
  try {
    clearGame(x.s);
    const guest = x.s.members[1]!;
    guest.awaitingRoster = true;
    await x.send(x.guest, { type: "resync" });
    clock.mockReturnValue(start + 12000);
    const c = await prepare(x);
    expect(x.state().members[0]?.exit?.successorId).toBeNull();
    clock.mockReturnValue(start + 16000);
    expect(successor(x.state())?.id).toBe(guest.id);
    Object.assign(x.guest, { readyState: 3 });
    await x.party.run(undefined, x.guest);
    const replies: string[] = [];
    x.host.send = (v) => {
      replies.push(JSON.parse(String(v)).type);
    };
    await x.send(x.host, c);
    expect(replies).toContain("exitRejected");
    expect(x.state().members).toHaveLength(2);
    expect(successor(x.state())?.id).toBe(guest.id);
    await x.party.run();
    await x.party.run();
    expect((await prepare(x)).permit).not.toBe(c.permit);
    expect(x.state().members[0]?.exit?.successorId).toBe(guest.id);
  } finally {
    clock.mockRestore();
  }
});
