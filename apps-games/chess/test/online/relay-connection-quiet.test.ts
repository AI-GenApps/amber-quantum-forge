import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ENDED_RESYNC_MS, QUIET_RESYNC_MS } from "../../src/online/net/relay-connection";
import { settle } from "./helpers";
import { hello, moveEvent, relay, setup } from "./relay-connection-harness";

describe("relay connection quiet period", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("reads the snapshot every so often while no frame arrives, and starts over on a frame", async () => {
    const t = setup();
    t.connection.start();
    await settle();
    t.last().open();
    relay(t.last(), hello(10));
    expect(t.log.resyncs).toBe(1);
    await vi.advanceTimersByTimeAsync(QUIET_RESYNC_MS - 1000);
    expect(t.log.resyncs).toBe(1);
    // A frame restarts the quiet period.
    relay(t.last(), { type: "event", seq: 11, payload: { events: [moveEvent(2, "e2e4")] } });
    await vi.advanceTimersByTimeAsync(QUIET_RESYNC_MS - 1000);
    expect(t.log.resyncs).toBe(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(t.log.resyncs).toBe(2);
    // A dropped socket reads nothing until it has joined again.
    relay(t.last(), { type: "pong" });
    t.last().drop(1006);
    await vi.advanceTimersByTimeAsync(QUIET_RESYNC_MS - 100);
    expect(t.log.resyncs).toBe(2);
  });

  it("reads far less often once the match is over", async () => {
    const t = setup();
    t.connection.start();
    await settle();
    t.last().open();
    relay(t.last(), hello(10));
    expect(t.log.resyncs).toBe(1);
    t.match.active = false;
    // The read already due still happens (it is what shows the end), then the period stretches.
    await vi.advanceTimersByTimeAsync(QUIET_RESYNC_MS);
    expect(t.log.resyncs).toBe(2);
    // Answer every ping, so the socket stays up for the whole stretched period.
    const wait = async (ms: number): Promise<void> => {
      for (let left = ms; left > 0; left -= 5000) {
        relay(t.last(), { type: "pong" });
        await vi.advanceTimersByTimeAsync(Math.min(5000, left));
      }
    };
    await wait(ENDED_RESYNC_MS - 1000);
    expect(t.log.resyncs).toBe(2);
    await wait(1000);
    expect(t.log.resyncs).toBe(3);
  });
});
