import { expect, test } from "bun:test";
import { savedSupport } from "@repo/duo-protocol/saved-party";
import { digest, random } from "../src/http";
import { info } from "../src/saved-delivery";
import { SavedParty } from "../src/saved-party";
import { clearGame, supported } from "../src/saved-state";
import { setup } from "./saved-runtime";

function room(active = false) {
  const x = setup();
  if (!active) clearGame(x.s);

  return { ...x, b: x.s.members[1]! };
}
type Room = ReturnType<typeof room>;
function edit(patch: unknown, authorityEpoch = 1) {
  return { type: "editRoom", requestId: random(), patch, authorityEpoch };
}
async function prepare(x: Room) {
  const { revision, sequence } = x.state();
  const requestId = random();
  await x.send(x.host, {
    type: "prepareExit",
    action: "makeHost",
    requestId,
    revision,
    sequence,
    successorId: x.b.id,
  });
  return { type: "makeHost", requestId, revision, permit: x.state().members[0]?.exit?.permit };
}
test("settings merge by field, reject replay and reach both members", async () => {
  const x = room();
  const guest: string[] = [],
    host: string[] = [];
  x.guest.send = (v) => guest.push(String(v));
  x.host.send = (v) => host.push(String(v));
  const first = edit({ name: "  Old name ", color: "mint" });
  await x.send(x.host, first);
  await x.send(x.host, edit({ name: "  Friday   night " }));
  await x.send(x.host, first);
  expect(x.state().style).toEqual({ name: "Friday night", color: "mint" });
  for (const frames of [guest, host]) expect(frames.join("")).toContain("Friday night");
  await x.send(x.guest, edit({ name: "forbidden" }));
  await x.send(x.host, edit({ name: "stale" }, 0));
  await x.send(x.host, edit({ name: "bad\u202e" }));
  expect(x.state().style?.name).toBe("Friday night");
  await x.send(x.host, edit({ name: " " }));
  expect(x.state().style).toEqual({ name: "", color: "mint" });
});
test("a pending request sees no room data and replacement invalidates the old invite", async () => {
  const x = room();
  const invite = random();
  x.s.invite = await digest(invite);
  x.ctx.storage.sql.exec("INSERT INTO invitations VALUES(?)", x.s.invite);
  const pending = x.socket(random());
  const messages: string[] = [];
  pending.send = (v) => messages.push(String(v));
  pending.close = (c) => messages.push(String(c));
  pending.serializeAttachment({ ...info(pending), until: Date.now() + 5000 });
  await x.send(pending, {
    type: "auth",
    ...savedSupport,
    profile: x.b.profile,
    secret: random(),
    invite,
  });
  await x.send(x.host, edit({ name: "hidden" }));
  expect(messages.join("")).toContain("pending");
  expect(messages.join("")).not.toContain("hidden");
  await x.send(x.host, { type: "rotate" });
  expect(messages).toContain("4003");
  expect(x.state().members).toHaveLength(2);
  expect(x.state().pending).toHaveLength(0);
  const old = x.socket(random());
  old.serializeAttachment({ ...info(old), until: Date.now() + 5000 });
  old.close = (c) => messages.push("old" + c);
  await x.send(old, {
    type: "auth",
    ...savedSupport,
    profile: x.b.profile,
    secret: random(),
    invite,
  });
  expect(messages).toContain("old4003");
});
test("no transfers in a game or to temporary or unestablished members", async () => {
  const active = room(true);
  expect((await prepare(active)).permit).toBeUndefined();
  expect(active.state().active).toEqual(active.s.active);
  for (const flag of ["temporary", "awaitingRoster"] as const) {
    const x = room();
    x.b[flag] = true;
    expect((await prepare(x)).permit).toBeUndefined();
    expect(x.state().ownerId).toBe(x.a.id);
  }
});
test("a changed name invalidates the permit and replay cannot take control", async () => {
  const x = room();
  const stale = await prepare(x);
  expect(stale.permit).toBeTruthy();
  await x.send(x.guest, { type: "profile", profile: { ...x.b.profile, name: "Different" } });
  await x.send(x.host, stale);
  expect(x.state().ownerId).toBe(x.a.id);
  const command = await prepare(x);
  await x.send(x.host, command);
  await x.send(x.host, command);
  expect(x.state().ownerId).toBe(x.b.id);
  expect(x.state().authorityEpoch).toBe(2);
  await x.send(x.host, { type: "remove", id: x.b.id });
  expect(x.state().members).toHaveLength(2);
});
test("transfer survives reconnect, former host leave and new owner delete", async () => {
  const x = room();
  const secret = random();
  x.b.hash = await digest(secret);
  await x.send(x.host, edit({ name: "Friday" }));
  await x.send(x.host, await prepare(x));
  const state = x.state();
  expect(supported(state)).toBe(true);
  expect(state.members[0]?.seat).toBe(1);
  expect(state.members[0]?.id).toBe(state.hostId);
  expect(state.ownerId).toBe(x.b.id);
  expect(state.schema).toBe(2);
  const ws = x.socket(random());
  ws.serializeAttachment({ ...info(ws), until: Date.now() + 5000 });
  await new SavedParty(x.ctx, x.env).message(
    ws,
    JSON.stringify({ type: "auth", ...savedSupport, secret, profile: x.b.profile }),
  );
  expect(x.state().members[0]?.connection).toBe(info(ws).connection);
  expect(x.state().style?.name).toBe("Friday");
  for (const [socket, action, id] of [
    [x.host, "leaveRoom", x.a.id],
    [ws, "deleteRoom", x.b.id],
  ] as const) {
    const requestId = random(),
      revision = x.state().revision;
    await x.send(socket, { type: "prepareExit", action, revision, successorId: null, requestId });
    const permit = x.state().members.find((m) => m.id === id)?.exit?.permit;
    expect(permit).toBeTruthy();
    await x.send(socket, { type: action, revision, requestId, permit });
    if (action === "leaveRoom") expect(x.state().members).toHaveLength(1);
    else expect(x.alarm()).toBe(0);
  }
});
test("the new host controls selection, requests and locking while scores stay with the same members", async () => {
  const x = room(true);
  x.gate.resolve();
  await x.send(x.host, x.finish);
  await x.send(x.guest, x.finish);
  const stamp = () => ({ revision: x.state().revision, generation: x.state().generation });
  await x.send(x.host, { type: "reset", ...stamp() });
  const scores = () =>
    Object.fromEntries(x.db.standings(x.state()).players.map((p) => [p.id, p.totals]));
  const before = scores(),
    history = x.db.standings(x.state()).recent;
  expect(history[0]?.winnerId).toBe(x.a.id);
  await x.send(x.host, await prepare(x));
  expect(x.state().ownerId).toBe(x.b.id);
  expect(scores()).toEqual(before);
  expect(x.db.standings(x.state()).recent).toEqual(history);
  expect(x.db.standings(x.state()).settings.seats).toEqual({ [x.a.id]: 1, [x.b.id]: 4 });
  await x.send(x.host, { type: "lock" });
  expect(x.state().invite).toBeTruthy();
  await x.send(x.guest, { type: "lock" });
  expect(x.state().invite).toBe("");
  for (const peer of [x.host, x.guest]) {
    await x.send(peer, { type: "select", game: "snakes-ladders", ...stamp() });
    expect(x.state().selected).toBe(peer === x.host ? null : "snakes-ladders");
  }
  for (const peer of [x.host, x.guest]) await x.send(peer, { type: "ready", ...stamp() });
  await x.send(x.host, { type: "start", ...stamp() });
  expect(x.state().active).toBeNull();
  await x.send(x.guest, { type: "start", ...stamp() });
  expect(x.state().active?.seatToId[1]).toBe(x.b.id);
  for (const peer of [x.host, x.guest]) await x.send(peer, { type: "ack", ...stamp() });
  const request = {
    requestId: "0".repeat(63) + "1",
    matchId: x.state().active?.matchId,
    ...stamp(),
  };
  await x.send(x.host, { type: "askChange", ...request });
  expect(x.state().active?.change?.from).toBe(x.a.id);
  await x.send(x.guest, { type: "keepPlaying", ...request });
  expect(x.state().active?.change?.declined).toBe(true);
});
