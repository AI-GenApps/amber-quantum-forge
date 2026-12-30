import { afterEach, expect, it, vi } from "vitest";
import { recall } from "../../two-player-shared/src/online/party/remembered";
import { SavedRoom } from "../../two-player-shared/src/online/party/savedRoom";

const room = "1".repeat(64),
  secret = "2".repeat(64),
  you = "3".repeat(64),
  matchId = "4".repeat(64);
const roster = { you, matchId, selected: "tic-tac-toe", revision: 1, generation: 1 } as NonNullable<
  SavedRoom["roster"]
>;
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
});
it("ordinary reset releases play and retains a missed vote until a terminal receipt", () => {
  vi.useFakeTimers();
  const send = vi.fn(),
    c = new SavedRoom(send);
  c.admit(room, secret, roster, false);
  c.finish(matchId, "tic-tac-toe", null);
  c.admit(room, secret, { ...roster, selected: null, matchId: null }, false);
  expect(c.saving).toBe(false);
  expect(c.outstanding).toBe(true);
  vi.advanceTimersByTime(31000);
  c.retry();
  expect(send.mock.calls.at(-1)?.[0]).toMatchObject({ type: "finish", matchId });
  c.receive({ type: "receipt", matchId, status: "saved" });
  expect(c.outstanding).toBe(false);
});
for (const type of ["deleteRoom", "leaveRoom"] as const)
  it("Stay waits for fresh admission after delayed " + type, () => {
    vi.useFakeTimers();
    const send = vi.fn(),
      c = new SavedRoom(send);
    c.admit(room, secret, roster, false);
    c.exit(type, vi.fn(), () => true);
    const req = send.mock.calls[0]![0];
    expect(req.type).toBe("prepareExit");
    c.receive({ type: "exitPermit", closes: false, requestId: req.requestId, permit: secret });
    vi.advanceTimersByTime(8100);
    c.stay();
    c.admit(room, secret, roster, false);
    expect(c.exiting).toBe(type);
    c.admit(room, secret, roster, true);
    expect(c.exiting).toBeUndefined();
    expect(recall(room, you)).toBeTruthy();
    expect(send.mock.calls.filter(([v]) => v.type === type)).toHaveLength(1);
  });
it("a reload before approval reuses the stored secret and resolves to the real seat", async () => {
  const { provision } = await import("../../two-player-shared/src/online/party/access");
  const invite = "5".repeat(64);
  const c = new SavedRoom(vi.fn());
  c.prepare(room, secret, false, invite);
  expect(recall(room)?.secret).toBe(secret);
  expect(await provision(false, room + "." + secret, true)).toMatchObject({
    secret,
    invite: undefined,
    modern: true,
  });
  const resumed = new SavedRoom(vi.fn());
  resumed.prepare(room, secret, false, invite);
  resumed.admit(room, secret, roster, true);
  expect(recall(room)).toEqual({ room, secret, member: you });
});
it("a recoverable seat retains more than sixteen unanswered votes beyond a day", () => {
  vi.useFakeTimers();
  const c = new SavedRoom(vi.fn());
  c.admit(room, secret, roster, false);
  for (let i = 0; i < 20; i++) c.finish(i.toString(16).padStart(64, "0"), "tic-tac-toe", null);
  vi.advanceTimersByTime(86400001);
  const send = vi.fn(),
    resumed = new SavedRoom(send);
  resumed.admit(room, secret, roster, true);
  for (let i = 0; i < 20; i++) {
    const vote = send.mock.calls.at(-1)?.[0];
    resumed.receive({ type: "receipt", matchId: vote.matchId, status: "unconfirmed" });
    vi.advanceTimersByTime(6500);
    resumed.retry();
  }
  expect(new Set(send.mock.calls.map(([v]) => v.matchId)).size).toBe(20);
  expect(resumed.outstanding).toBe(false);
});
for (const type of ["deleteRoom", "leaveRoom"] as const)
  it("reload during Stay verifies a completed " + type + " without replaying it", async () => {
    vi.stubGlobal("alert", vi.fn());
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(null, { status: type === "deleteRoom" ? 410 : 403 })),
    );
    const original = vi.fn();
    const c = new SavedRoom(original);
    c.admit(room, secret, roster, false);
    c.exit(type, vi.fn(), () => true);
    c.receive({
      type: "exitPermit",
      closes: false,
      requestId: original.mock.calls[0]![0].requestId,
      permit: secret,
    });
    c.stay();
    const send = vi.fn(),
      reloaded = new SavedRoom(send);
    reloaded.prepare(room, secret, false);
    expect(reloaded.staying).toBe(true);
    await reloaded.verifyExit(secret);
    expect(reloaded.departed).toBe(true);
    expect(alert).toHaveBeenCalledOnce();
    expect(recall(room, you)).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });
it("Skip discards only the player's own queued vote before a reload", () => {
  vi.useFakeTimers();
  const c = new SavedRoom(vi.fn());
  c.admit(room, secret, roster, false);
  c.finish(matchId, "tic-tac-toe", null);
  vi.advanceTimersByTime(11000);
  c.proceed();
  const resumed = new SavedRoom(vi.fn());
  resumed.admit(room, secret, roster, true);
  expect(resumed.outstanding).toBe(false);
});
it("a new tab can recover a granted seat after the invitation was revoked", async () => {
  const { provision } = await import("../../two-player-shared/src/online/party/access");
  const invite = "5".repeat(64);
  const guest = new SavedRoom(vi.fn());
  guest.prepare(room, secret, false, invite);
  sessionStorage.clear();
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ you }))
    .mockResolvedValue(new Response(null, { status: 403 }));
  vi.stubGlobal("fetch", fetch);
  expect(await provision(false, room + "." + invite)).toMatchObject({
    secret,
    modern: true,
    invite: undefined,
  });
  expect(fetch).toHaveBeenCalledOnce();
});
it("an approval is never requested with an unstorable key", () => {
  vi.stubGlobal("localStorage", undefined);
  vi.stubGlobal("sessionStorage", undefined);
  expect(() => new SavedRoom(vi.fn()).prepare(room, secret, false, "5".repeat(64))).toThrow(
    "Room key storage unavailable",
  );
});
for (const n of [8, 30])
  it(
    "paces " + n + " queued finishes during a running match and prioritizes the current one",
    () => {
      vi.useFakeTimers();
      const c = new SavedRoom(vi.fn());
      c.admit(room, secret, roster, false);
      c.finish(matchId, "tic-tac-toe", null);
      for (let i = 1; i < n; i++) c.finish(i.toString(16).padStart(64, "0"), "tic-tac-toe", null);
      const send = vi.fn(),
        resumed = new SavedRoom(send);
      resumed.admit(room, secret, roster, true);
      expect(send.mock.calls[0]?.[0].matchId).toBe(matchId);
      for (let i = 0; i < 60; i++) {
        vi.advanceTimersByTime(1000);
        resumed.retry();
      }
      expect(send.mock.calls.length).toBeLessThan(12);
      expect(send.mock.calls.length).toBeGreaterThan(5);
      expect(resumed.outstanding).toBe(true);
    },
  );
for (const reason of ["deny", "cancel", "expiry"])
  it("hides and cleans a pending key on " + reason + " without reapplying", async () => {
    const { rooms } = await import("../../two-player-shared/src/online/party/remembered");
    const { provision, saved } = await import("../../two-player-shared/src/online/party/access");
    const { lookup } = await import("../../two-player-shared/src/online/party/roomList");
    const c = new SavedRoom(vi.fn());
    c.prepare(room, secret, false, "5".repeat(64));
    expect(rooms()).toEqual([]);
    expect((await provision(false, saved()!, true)).invite).toBeUndefined();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(null, { status: reason === "expiry" ? 410 : 403 })),
    );
    expect((await lookup(rooms(true)[0]!)).status).toBe("gone");
    expect(rooms(true)).toEqual([]);
    expect(saved()).toBeNull();
  });
it("remains openable if storage fills between requesting and receiving membership", async () => {
  const { lobbyFixture } = await import("../../../packages/duo-protocol/src/lobby-fixture");
  const { lookup } = await import("../../two-player-shared/src/online/party/roomList");
  const c = new SavedRoom(vi.fn());
  c.prepare(room, secret, false, "5".repeat(64));
  const pending = recall(room)!;
  const original = pending.member;
  for (const [name, store] of Object.entries({ localStorage, sessionStorage })) {
    vi.stubGlobal(name, {
      key: store.key.bind(store),
      length: store.length,
      getItem: store.getItem.bind(store),
      removeItem: store.removeItem.bind(store),
      setItem() {
        throw Error("quota");
      },
    });
  }
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json({
        you: "a".repeat(64),
        standings: lobbyFixture.pair,
        turn: null,
        unfinished: null,
      }),
    ),
  );
  const entry = await lookup(pending, true);
  expect(entry.status).toBe("ready");
  expect(recall(room, entry.openAs ?? entry.key.member)?.secret).toBe(secret);
  expect(recall(room, original)?.secret).toBe(secret);
});
it("warns at capacity and persists the overflow once a terminal receipt frees space", () => {
  const c = new SavedRoom(vi.fn());
  c.admit(room, secret, roster, false);
  for (let i = 1; i <= 65; i++) c.finish(i.toString(16).padStart(64, "0"), "tic-tac-toe", null);
  const stored = () => Object.keys(localStorage).filter((k) => k.startsWith("duo.finish."));
  expect(stored()).toHaveLength(64);
  expect(c.unsaved).toBe(true);
  c.receive({ type: "receipt", matchId: "1".padStart(64, "0"), status: "unconfirmed" });
  expect(c.unsaved).toBe(false);
  expect(stored()).toHaveLength(64);
  expect(stored().some((k) => k.endsWith("41".padStart(64, "0")))).toBe(true);
});
it("checks disk and memory before answering a pending receipt, even during backoff", () => {
  const send = vi.fn(),
    c = new SavedRoom(send),
    other = new SavedRoom(vi.fn());
  const pending = { type: "receipt" as const, status: "pending" as const, matchId };
  const lobby = { ...roster, selected: null, matchId: null };
  c.receive(pending);
  expect(send).not.toHaveBeenCalled();
  c.admit(room, secret, roster, false);
  c.admit(room, secret, { ...lobby, afterMatchId: matchId }, false);
  expect(send).not.toHaveBeenCalled();
  c.finish(matchId, "tic-tac-toe", null);
  c.receive({ type: "retryFinish", matchId });
  localStorage.clear();
  c.admit(room, secret, lobby, false);
  other.admit(room, secret, lobby, false);
  other.finish(secret, "tic-tac-toe", null);
  c.receive({ ...pending, matchId: secret });
  expect(send.mock.calls.map(([v]) => v.type)).toEqual(["finish"]);
  c.receive({ ...pending, matchId: room });
  expect(send).toHaveBeenLastCalledWith({ type: "noReport", matchId: room });
});
it("resends only the newest progress after reconnect and pause, never across matches", () => {
  const send = vi.fn(),
    c = new SavedRoom(send);
  const playing = { ...roster, phase: "playing" as const };
  c.admit(room, secret, playing, false);
  c.progress(matchId, 1, { move: 1 });
  c.progress(matchId, 3, { move: 3 });
  send.mockClear();
  c.admit(room, secret, { ...playing, phase: "paused" }, true);
  expect(send).not.toHaveBeenCalled();
  c.admit(room, secret, playing, false);
  c.admit(room, secret, playing, false);
  c.admit(room, secret, { ...playing, matchId: secret }, true);
  expect(send).toHaveBeenCalledExactlyOnceWith({
    type: "progress",
    matchId,
    move: 3,
    feed: { move: 3 },
  });
});
it("retains the final public position when a dropped finish is retried after reload", () => {
  const send = vi.fn(),
    c = new SavedRoom(send);
  c.admit(room, secret, roster, false);
  const feed = { game: "tic-tac-toe", board: { move: 18 } };
  c.finish(matchId, "tic-tac-toe", you, feed);
  send.mockClear();
  new SavedRoom(send).admit(room, secret, roster, true);
  expect(send).toHaveBeenCalledExactlyOnceWith({
    type: "finish",
    matchId,
    game: "tic-tac-toe",
    winnerId: you,
    feed,
  });
});
