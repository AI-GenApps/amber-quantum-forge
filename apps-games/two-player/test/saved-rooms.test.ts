import { partyOffer, savedSupport } from "@repo/duo-protocol/party";
import { afterEach, expect, it, vi } from "vitest";
import { provision } from "../../two-player-shared/src/online/party/access";
import {
  forgetRoom,
  Outbox,
  recall,
  remember,
  rooms,
} from "../../two-player-shared/src/online/party/remembered";
import { SavedRoom } from "../../two-player-shared/src/online/party/savedRoom";

const room = "a".repeat(64),
  secret = "b".repeat(64),
  member = "c".repeat(64);
const key = { room, secret, member };
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
});
it("stores only versioned room credentials and rejects damaged keys", () => {
  expect(remember(key)).toBe(true);
  expect(JSON.parse(localStorage.getItem("duo.saved.v1." + room)!)).toEqual({ secret, member });
  localStorage.setItem("duo.saved.v1." + member, "{}");
  localStorage.setItem("duo.saved.v1." + secret, "{");
  expect(rooms()).toEqual([key]);
  expect(remember({ ...key, secret: "bad" })).toBe(false);
  forgetRoom(room, secret);
  expect(recall(room)).toEqual(key);
  forgetRoom(room, member);
  expect(rooms()).toEqual([]);
});
it("reopens directly without a request or revealing a new invite", async () => {
  remember(key);
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  expect(await provision(false, room + "." + secret, true)).toMatchObject({
    room,
    secret,
    modern: true,
    invite: undefined,
  });
  expect(fetch).not.toHaveBeenCalled();
});
for (const status of [400, 429, 503])
  it("does not repeat a rejected creation request " + status, async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ error: "incompatible" }, { status }));
    vi.stubGlobal("fetch", fetch);
    await expect(provision(true)).rejects.toThrow();
    expect(fetch).toHaveBeenCalledOnce();
    expect(JSON.parse(fetch.mock.calls[0]![1].body)).toEqual(partyOffer);
  });
for (const status of [200, 404, 409, 410, 429])
  it("detects invitation response " + status, async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(savedSupport, { status })));
    const result = provision(false, room + "." + secret);
    if (status === 410) await expect(result).rejects.toThrow();
    else expect(await result).toMatchObject({ modern: status === 200, invite: secret });
  });
it("retries at most one report per interval, persists only 16, removes receipts and expires stale reports", () => {
  vi.useFakeTimers();
  const q = new Outbox();
  q.open(room, member);
  for (let i = 0; i < 20; i++) q.queue(i.toString(16).padStart(64, "0"), "tic-tac-toe", member);
  const k = "duo.finish.v1." + room + "." + member;
  expect(Object.keys(localStorage).filter((key) => key.startsWith(k + "."))).toHaveLength(16);
  const resumed = new Outbox();
  resumed.open(room, member);
  const send = vi.fn();
  resumed.flush(send);
  resumed.flush(send);
  expect(send).toHaveBeenCalledTimes(1);
  resumed.ack(send.mock.calls[0]![0].matchId);
  expect(Object.keys(localStorage).filter((key) => key.startsWith(k + "."))).toHaveLength(15);
  vi.advanceTimersByTime(8000);
  resumed.flush(send);
  expect(send).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(86400000);
  resumed.flush(send);
  expect(send).toHaveBeenCalledTimes(2);
  expect(Object.keys(localStorage).filter((key) => key.startsWith(k + "."))).toHaveLength(0);
});
it("ignores stale history responses and sends the selected scope and cursor", () => {
  const send = vi.fn(),
    receive = vi.fn(),
    room = new SavedRoom(send);
  room.history("room", undefined, undefined, receive);
  room.history("pair", "chess", 23, receive);
  expect(send.mock.calls[1]![0]).toMatchObject({ scope: "pair", game: "chess", before: 23 });
  for (const [command] of send.mock.calls)
    room.receive({
      type: "historyPage",
      requestId: command.requestId,
      nextBefore: null,
      results: [],
    });
  expect(receive).toHaveBeenCalledOnce();
});
