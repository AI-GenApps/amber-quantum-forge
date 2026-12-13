import { afterEach, describe, expect, it, vi } from "vitest";
import { BACKOFF_BASE_MS, BACKOFF_MAX_MS, backoffMs } from "../src/daily-queue";
import { onlineKeys } from "../src/keys";
import { GAME, makeOnline, paths } from "./helpers";

const keys = onlineKeys(GAME);
// makeOnline's clock starts at 1_000_000 ms (1970): use dates relative to a real "now" instead.
const TODAY = "2026-12-13";
const NOW = Date.UTC(2026, 11, 13, 12, 0, 0);
const setNow = (m: ReturnType<typeof makeOnline>) => {
  m.clock.now = NOW;
};
const queued = (m: ReturnType<typeof makeOnline>) =>
  JSON.parse(m.storage.entries.get(keys.dailyQueue) ?? "[]") as Array<{
    date: string;
    moves: string;
    attempts: number;
    nextAttemptAtMs: number;
  }>;

afterEach(() => {
  vi.useRealTimers();
});

describe("backoffMs", () => {
  it("doubles from 30 s up to a 30 minute cap", () => {
    expect(backoffMs(1)).toBe(BACKOFF_BASE_MS);
    expect(backoffMs(2)).toBe(60_000);
    expect(backoffMs(3)).toBe(120_000);
    expect(backoffMs(30)).toBe(BACKOFF_MAX_MS);
  });
});

describe("daily queue", () => {
  it("submits the moves and reports the server's replayed result", async () => {
    const m = makeOnline();
    setNow(m);
    const outcome = await m.online.daily.submit(TODAY, "ABCD");
    expect(outcome).toMatchObject({
      status: "submitted",
      response: { accepted: true, date: TODAY, score: 40, rank: 1 },
    });
    expect(m.server.callsTo("POST", paths.dailySubmit)[0]?.body).toEqual({
      date: TODAY,
      moves: "ABCD",
    });
    expect(m.online.daily.state.get()).toMatchObject({ pending: 0, lastResult: { score: 40 } });
    expect(m.storage.entries.has(keys.dailyQueue)).toBe(false);
  });

  it("queues an offline result on the device and retries with backoff until it gets through", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const m = makeOnline();
    setNow(m);
    m.server.offline = true;
    expect(await m.online.daily.submit(TODAY, "ABCD")).toEqual({ status: "queued" });
    expect(m.online.daily.state.get().pending).toBe(1);
    expect(queued(m)).toEqual([
      { date: TODAY, moves: "ABCD", attempts: 1, nextAttemptAtMs: NOW + BACKOFF_BASE_MS },
    ]);

    // Too early: nothing is sent.
    // Offline, the sign-in fails before the POST, so count every request that was tried.
    const posts = () => m.server.calls.length;
    const first = posts();
    await m.online.daily.flush();
    expect(posts()).toBe(first);

    // Still offline when the timer fires: the next wait doubles.
    m.clock.now += BACKOFF_BASE_MS;
    await vi.advanceTimersByTimeAsync(BACKOFF_BASE_MS);
    expect(posts()).toBeGreaterThan(first);
    expect(queued(m)[0]).toMatchObject({ attempts: 2, nextAttemptAtMs: m.clock.now + 60_000 });

    // The network is back: the timer sends it and the queue empties.
    m.server.offline = false;
    m.clock.now += 60_000;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(m.online.daily.state.get()).toMatchObject({ pending: 0, lastResult: { date: TODAY } });
    expect(m.server.player("guest-1").daily.get(TODAY)?.moves).toBe("ABCD");
    expect(m.storage.entries.has(keys.dailyQueue)).toBe(false);
    m.online.daily.dispose();
  });

  it("a forced flush (app start or resume) ignores the backoff", async () => {
    const m = makeOnline();
    setNow(m);
    m.server.offline = true;
    await m.online.daily.submit(TODAY, "ABCD");
    m.server.offline = false;
    await m.online.daily.flush(true);
    expect(m.online.daily.state.get().pending).toBe(0);
    m.online.daily.dispose();
  });

  it("survives a restart: a new instance reads the queue and sends it", async () => {
    const m = makeOnline();
    setNow(m);
    m.server.offline = true;
    await m.online.daily.submit(TODAY, "ABCD");
    m.online.daily.dispose();
    const { createDailyQueue } = await import("../src/daily-queue");
    const again = createDailyQueue({
      configured: true,
      api: m.online.api,
      storage: m.storage,
      queueKey: keys.dailyQueue,
      now: m.now,
    });
    await again.hydrate();
    expect(again.state.get().pending).toBe(1);
    m.server.offline = false;
    await again.flush(true);
    expect(again.state.get()).toMatchObject({ pending: 0, lastResult: { score: 40 } });
    again.dispose();
  });

  it("keeps one result per date (the later replaces the earlier) and several dates side by side", async () => {
    const m = makeOnline();
    setNow(m);
    m.server.offline = true;
    await m.online.daily.submit(TODAY, "AB");
    await m.online.daily.submit(TODAY, "ABCDE");
    await m.online.daily.submit("2026-12-12", "ZZ");
    expect(queued(m).map((entry) => [entry.date, entry.moves])).toEqual([
      [TODAY, "ABCDE"],
      ["2026-12-12", "ZZ"],
    ]);
    m.online.daily.dispose();
  });

  it("drops a result the server refuses for good and does not retry it", async () => {
    const m = makeOnline();
    setNow(m);
    expect(await m.online.daily.submit(TODAY, "BAD")).toEqual({
      status: "rejected",
      code: "invalid_replay",
    });
    expect(m.online.daily.state.get()).toMatchObject({
      pending: 0,
      lastRejected: { date: TODAY, code: "invalid_replay" },
    });
    expect(m.storage.entries.has(keys.dailyQueue)).toBe(false);
  });

  it("retries after a server fault or a refused session instead of dropping the result", async () => {
    const m = makeOnline();
    setNow(m);
    m.server.down = true;
    expect(await m.online.daily.submit(TODAY, "ABCD")).toEqual({ status: "queued" });
    m.server.down = false;
    m.server.rejectTokens = true;
    await m.online.daily.flush(true);
    expect(m.online.daily.state.get().pending).toBe(1);
    m.server.rejectTokens = false;
    await m.online.daily.flush(true);
    expect(m.online.daily.state.get().pending).toBe(0);
    m.online.daily.dispose();
  });

  it("drops a result whose date left the submission window without asking the server", async () => {
    const m = makeOnline();
    setNow(m);
    m.server.offline = true;
    await m.online.daily.submit("2026-12-12", "AB");
    m.clock.now = Date.UTC(2026, 11, 15, 12);
    m.server.offline = false;
    const before = m.server.callsTo("POST", paths.dailySubmit).length;
    await m.online.daily.flush(true);
    expect(m.server.callsTo("POST", paths.dailySubmit)).toHaveLength(before);
    expect(m.online.daily.state.get()).toMatchObject({
      pending: 0,
      lastRejected: { date: "2026-12-12", code: "date_out_of_window" },
    });
  });

  it("rejects malformed input locally", async () => {
    const m = makeOnline();
    setNow(m);
    expect(await m.online.daily.submit("not-a-date", "AB")).toMatchObject({ status: "rejected" });
    expect(await m.online.daily.submit(TODAY, "")).toMatchObject({ status: "rejected" });
    expect(m.server.callsTo("POST", paths.dailySubmit)).toHaveLength(0);
  });

  it("forget clears the queue and the timer", async () => {
    const m = makeOnline();
    setNow(m);
    m.server.offline = true;
    await m.online.daily.submit(TODAY, "AB");
    await m.online.daily.forget();
    expect(m.online.daily.state.get().pending).toBe(0);
    expect(m.storage.entries.has(keys.dailyQueue)).toBe(false);
  });

  it("is unavailable without configuration: nothing sent, nothing queued", async () => {
    const m = makeOnline({ config: { apiBase: "", firebase: null, fakeAuth: false } });
    expect(await m.online.daily.submit(TODAY, "AB")).toEqual({ status: "unavailable" });
    await m.online.daily.flush(true);
    await m.online.daily.hydrate();
    expect(m.fetchSpy).not.toHaveBeenCalled();
    expect(m.storage.entries.size).toBe(0);
  });
});
