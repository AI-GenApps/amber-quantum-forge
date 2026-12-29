import { partyOffer, savedSupport, support } from "@repo/duo-protocol/party";
import { afterEach, expect, it, vi } from "vitest";
import { lobbyFixture } from "../../../packages/duo-protocol/src/lobby-fixture";
import { provision } from "../../two-player-shared/src/online/party/access";
import { outcome } from "../../two-player-shared/src/online/party/lobby/data";
import {
  Outbox,
  recall,
  remember,
  rooms,
} from "../../two-player-shared/src/online/party/remembered";
import { invalidate, lookup, pageSize } from "../../two-player-shared/src/online/party/roomList";
import { departure, roomDate } from "../../two-player-shared/src/online/party/roomNotices";
import { SavedRoom } from "../../two-player-shared/src/online/party/savedRoom";

const room = "1".repeat(64),
  secret = "2".repeat(64),
  member = "a".repeat(64),
  invite = "3".repeat(64);
const key = { room, secret, member };
const match = "4".repeat(64);
const other = "5".repeat(64);
const body = { you: member, standings: lobbyFixture.pair, turn: null, unfinished: null };
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
  invalidate(room, member);
});
for (const version of [support.version, savedSupport.version])
  it("one creation request for " + version, async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ version, room, secret, invite }));
    vi.stubGlobal("fetch", fetch);
    expect(await provision(true)).toMatchObject({
      room,
      secret,
      modern: version === savedSupport.version,
    });
    expect(fetch).toHaveBeenCalledOnce();
    expect(fetch.mock.calls[0]![0]).toContain("?offer=party-4");
    expect(JSON.parse(fetch.mock.calls[0]![1].body)).toEqual({
      ...partyOffer,
      versions: ["party-2"],
    });
  });
for (const status of [429, 503, 404])
  it("retains a member credential on summary " + status, async () => {
    remember(key);
    const fetch = vi.fn().mockResolvedValue(Response.json({}, { status }));
    vi.stubGlobal("fetch", fetch);
    expect(await provision(false, room + "." + invite)).toMatchObject({
      modern: true,
      secret,
      invite: undefined,
    });
    expect(fetch).toHaveBeenCalledOnce();
    expect(recall(room)).toEqual(key);
    expect(await provision(false, other + "." + invite)).toMatchObject({ modern: false, invite });
  });
it("requires a definite rejection and admission before replacing a stored key", async () => {
  remember(key);
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({}, { status: 403 }))
      .mockResolvedValueOnce(Response.json(savedSupport)),
  );
  const seat = await provision(false, room + "." + invite);
  expect(seat.secret).not.toBe(secret);
  expect(recall(room)).toEqual(key);
});
it("keeps a tab key when persistent storage is blocked", () => {
  vi.stubGlobal("localStorage", undefined);
  expect(remember(key)).toBe(false);
  expect(rooms()).toEqual([key]);
  expect(recall(room)).toEqual(key);
});
it("two tabs acknowledging different reports cannot erase each other", () => {
  const a = new Outbox(),
    b = new Outbox();
  a.open(room, member);
  a.queue(match, "tic-tac-toe", member);
  b.open(room, member);
  a.queue(other, "tic-tac-toe", member);
  b.ack(match);
  const c = new Outbox();
  c.open(room, member);
  const send = vi.fn();
  c.flush(send);
  expect(send).toHaveBeenCalledWith(expect.objectContaining({ matchId: other }));
});
it("prunes old reports when listing even if their rooms are never reopened", () => {
  vi.useFakeTimers();
  const q = new Outbox();
  q.open(room, member);
  q.queue(match, "tic-tac-toe", null);
  vi.advanceTimersByTime(86400000);
  rooms();
  expect(localStorage.length).toBe(0);
});
it("reports storage failure until a terminal receipt", () => {
  const saved = new SavedRoom(vi.fn());
  vi.stubGlobal("localStorage", {
    setItem() {
      throw Error("quota");
    },
    removeItem: vi.fn(),
  });
  saved.finish(match, "tic-tac-toe", null);
  expect(saved.unsaved).toBe(true);
  saved.receive({ type: "receipt", matchId: match, status: "pending" });
  expect(saved.unsaved).toBe(true);
  const version = saved.historyVersion;
  saved.receive({ type: "receipt", matchId: match, status: "disputed" });
  expect(saved.unsaved).toBe(false);
  expect(saved.historyVersion).toBeGreaterThan(version);
});
it("orders recent rooms and fetches one copy of a summary per cache window", async () => {
  vi.useFakeTimers();
  remember(key);
  remember({ ...key, room: other });
  expect(rooms().map((k) => k.room)).toEqual([other, room]);
  expect(pageSize).toBeLessThan(60);
  const fetch = vi.fn().mockImplementation(() => Response.json(body));
  vi.stubGlobal("fetch", fetch);
  await Promise.all([lookup(key), lookup(key)]);
  expect((await lookup(key)).status).toBe("ready");
  expect(fetch).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(16000);
  await lookup(key);
  expect(fetch).toHaveBeenCalledTimes(2);
});
it("does not offer forgetting for malformed identity or turn", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ ...body, you: other }))
      .mockResolvedValueOnce(Response.json({ ...body, turn: 5 })),
  );
  expect((await lookup(key)).status).toBe("offline");
  expect((await lookup(key)).status).toBe("offline");
});
it("names the successor and explains both removal and leaving", () => {
  const saved = new SavedRoom(vi.fn());
  saved.data = lobbyFixture.pair;
  Object.assign(saved, {
    roster: {
      sequence: 2,
      you: member,
      ownerId: member,
      successorId: "b".repeat(64),
      matchId: match,
    },
  });
  expect(departure(saved)).toContain("Lee will own");
  for (const message of [departure(saved), departure(saved, "Lee")]) {
    expect(message).toContain("end for everyone");
    expect(message).toContain("Scores stay");
    expect(message).toContain("new invitation");
  }
});
it("distinguishes a former winner and uses readable dates", () => {
  expect(
    outcome({ game: "chess", source: "table", winnerId: other }, lobbyFixture.pair, member),
  ).toBe("Former player won");
  expect(roomDate(new Date(2027, 2, 29).getTime())).toBe("29 Mar 2027");
});
it("backs off even on retry taps after 429", async () => {
  vi.useFakeTimers();
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({}, { status: 429 }))
    .mockResolvedValueOnce(Response.json(body));
  vi.stubGlobal("fetch", fetch);
  await lookup(key);
  await lookup(key);
  await lookup({ ...key, room: other });
  expect(fetch).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(60001);
  expect((await lookup(key)).status).toBe("ready");
});
it("retains two already-approved keys for one browser and reuses a working seat", async () => {
  const b = { room, member: other, secret: match };
  remember(key);
  remember(b);
  expect(rooms()).toEqual([key, b]);
  expect(recall(room, other)).toEqual(b);
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({}, { status: 403 }))
      .mockResolvedValueOnce(Response.json(body)),
  );
  expect(await provision(false, room + "." + invite)).toMatchObject({
    secret: match,
    modern: true,
    invite: undefined,
  });
  expect(await provision(false, room + "." + match, true)).toMatchObject({
    secret: match,
    modern: true,
  });
});
it("uses the seat admitted in another tab during invitation lookup", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      remember(key);
      return Response.json(savedSupport);
    }),
  );
  expect(await provision(false, room + "." + invite)).toMatchObject({ secret, invite: undefined });
});
it("backs off finish attempts across repeated budget disconnects", () => {
  vi.useFakeTimers();
  const send = vi.fn(),
    saved = new SavedRoom(send);
  const roster = { you: member, matchId: match } as NonNullable<SavedRoom["roster"]>;
  saved.admit(room, secret, roster, false);
  saved.finish(match, "tic-tac-toe", null);
  for (let i = 0; i < 10; i++) {
    vi.advanceTimersByTime(520);
    saved.admit(room, secret, roster, true);
  }
  expect(send).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(5000);
  saved.retry();
  expect(send).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(3000);
  saved.retry();
  expect(send).toHaveBeenCalledTimes(3);
});
it("offers an explicit escape only after ten seconds without a receipt", () => {
  vi.useFakeTimers();
  const saved = new SavedRoom(vi.fn()),
    next = vi.fn();
  saved.finish(match, "tic-tac-toe", null);
  expect(saved.defer(next)).toBe(true);
  vi.advanceTimersByTime(9999);
  expect(saved.canSkip).toBe(false);
  expect(next).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(saved.canSkip).toBe(true);
  saved.proceed();
  expect(next).toHaveBeenCalledOnce();
  expect(saved.saving).toBe(false);
});
it("tries pending delivery before departure and warns until confirmed", async () => {
  vi.useFakeTimers();
  const send = vi.fn(),
    saved = new SavedRoom(send);
  saved.finish(match, "tic-tac-toe", null);
  saved.receive({ type: "receipt", matchId: match, status: "pending" });
  expect(saved.saving).toBe(false);
  vi.advanceTimersByTime(5000);
  const leave = saved.prepareLeave();
  await vi.advanceTimersByTimeAsync(800);
  await leave;
  expect(send).toHaveBeenCalledTimes(2);
  expect(departure(saved)).toContain("may not be saved");
  saved.receive({ type: "receipt", matchId: match, status: "saved" });
  expect(departure(saved)).not.toContain("may not be saved");
});
it("caps the per-result cooldown at thirty seconds after prolonged rejection", () => {
  vi.useFakeTimers();
  const q = new Outbox(),
    send = vi.fn();
  q.open(room, member);
  q.queue(match, "tic-tac-toe", null);
  q.flush(send);
  for (const wait of [4000, 8000, 16000, 30000, 30000, 30000]) {
    const before = send.mock.calls.length;
    vi.advanceTimersByTime(wait - 1);
    q.flush(send);
    expect(send).toHaveBeenCalledTimes(before);
    vi.advanceTimersByTime(1);
    q.flush(send);
    expect(send).toHaveBeenCalledTimes(before + 1);
  }
});
