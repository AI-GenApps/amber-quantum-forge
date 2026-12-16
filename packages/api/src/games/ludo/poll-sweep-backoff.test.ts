import { describe, expect, it } from "vitest";
import { POLL_SWEEP_BACKOFF_MS, PollSweepBackoff } from "./poll-sweep-backoff";

describe("PollSweepBackoff", () => {
  it("allows a sweep for a ticket it has not seen", () => {
    expect(new PollSweepBackoff().allows("t1", 1_000)).toBe(true);
  });

  it("holds back further sweeps for a ticket a sweep left searching, until the interval ends", () => {
    const backoff = new PollSweepBackoff();
    backoff.recordUnseated("t1", 1_000);
    expect(backoff.allows("t1", 1_000 + POLL_SWEEP_BACKOFF_MS - 1)).toBe(false);
    expect(backoff.allows("t1", 1_000 + POLL_SWEEP_BACKOFF_MS)).toBe(true);
  });

  it("tracks tickets independently", () => {
    const backoff = new PollSweepBackoff();
    backoff.recordUnseated("t1", 1_000);
    expect(backoff.allows("t2", 1_001)).toBe(true);
  });
});
