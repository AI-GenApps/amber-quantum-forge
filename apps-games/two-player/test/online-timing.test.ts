import { expect, it } from "vitest";
import { TapQueue, Timing } from "../../two-player-shared/src/online/timing";

it.each([20, 80, 150])("queues both roles against the same deadline at %i ms RTT", (rtt) => {
  for (const asymmetry of [-0.2, 0, 0.2]) {
    const timing = new Timing();
    for (const jitter of [0, 12, 4, 0]) {
      const sent = 500;
      timing.record(sent, sent + 200 + rtt * (0.5 + asymmetry), sent + rtt + jitter);
    }
    expect(timing.synced).toBe(true);
    expect(Math.abs(timing.best.offset - 200)).toBeLessThan(50);
    for (const first of ["p1", "p2"] as const) {
      const second = first === "p1" ? "p2" : "p1";
      const queue = new TapQueue();
      const applied: string[] = [];
      expect(queue.enqueue(first, 1000, 1000)).toBe(true);
      expect(queue.enqueue(second, 1000, 1000 + rtt * 0.7)).toBe(true);
      queue.flush(1149, (seat) => applied.push(seat));
      expect(applied).toEqual([]);
      queue.flush(1150, (seat) => applied.push(seat));
      expect(applied).toEqual([first, second]);
      expect(queue.enqueue(first, 1000, 1300)).toBe(false);
    }
  }
});
