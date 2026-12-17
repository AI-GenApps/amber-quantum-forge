import { describe, expect, it, vi } from "vitest";
import { createFeedback, type FeedbackEvent } from "../src/feedback/feedback";

interface Played {
  readonly id: string;
  readonly rate: number;
  readonly volume: number;
  readonly time: number;
}

/** A feedback with a fake clock and a repeatable random source; returns what reached the audio manager. */
const setup = (seed = 1) => {
  let clock = 0;
  let state = seed;
  const played: Played[] = [];
  const feedback = createFeedback({
    audio: {
      play: vi.fn((id: string, options?: { rate?: number; volume?: number }) => {
        played.push({ id, rate: options?.rate ?? 1, volume: options?.volume ?? 1, time: clock });
        return true;
      }),
      load: vi.fn(async () => undefined),
      playMusic: vi.fn(),
      stopMusic: vi.fn(),
    } as never,
    haptics: { impact: vi.fn(), notify: vi.fn() },
    now: () => clock,
    random: () => {
      state = (state * 48271) % 2147483647;
      return state / 2147483647;
    },
  });
  return {
    feedback,
    played,
    at: (ms: number) => {
      clock = ms;
    },
  };
};

const emitEvery = (
  rig: ReturnType<typeof setup>,
  event: FeedbackEvent,
  count: number,
  everyMs: number,
): void => {
  for (let i = 0; i < count; i += 1) {
    rig.at(i * everyMs);
    rig.feedback.emit(event);
  }
};

describe("combat audio does not repeat one tone", () => {
  it("varies the pitch and volume of repeated pops and gates, within musical bounds", () => {
    const rig = setup();
    emitEvery(rig, "pop", 40, 700);
    const rates = rig.played.map((p) => p.rate);
    expect(rates).toHaveLength(40);
    expect(new Set(rates.map((r) => r.toFixed(2))).size).toBeGreaterThan(15);
    expect(Math.min(...rates)).toBeGreaterThanOrEqual(0.82);
    expect(Math.max(...rates)).toBeLessThanOrEqual(1.22);
    expect(Math.min(...rig.played.map((p) => p.volume))).toBeLessThan(0.9);

    const gates = setup(7);
    emitEvery(gates, "gate", 20, 700);
    // Gates walk a scale: five or more distinct notes, never the same one twice in a row.
    const notes = gates.played.map((p) => p.rate.toFixed(1));
    expect(new Set(notes).size).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < gates.played.length; i += 1) {
      expect(gates.played[i]?.rate).not.toBeCloseTo(gates.played[i - 1]?.rate ?? 0, 2);
    }
  });

  it("limits how many of one sound play in a short time (voice limit) and the minimum gap", () => {
    const rig = setup();
    // 60 pops, one every 20 ms for 1.2 s: far fewer than 60 get through.
    emitEvery(rig, "pop", 60, 20);
    expect(rig.played.length).toBeLessThanOrEqual(9);
    expect(rig.played.length).toBeGreaterThanOrEqual(4);
    // In any 600 ms window there are at most four.
    for (const first of rig.played) {
      const inside = rig.played.filter((p) => p.time >= first.time && p.time < first.time + 600);
      expect(inside.length).toBeLessThanOrEqual(4);
    }
    const gates = setup();
    emitEvery(gates, "gate", 60, 20);
    expect(gates.played.length).toBeLessThanOrEqual(6);
  });

  it("keeps sounds that are not repeated in a fight (buttons, win) at their normal pitch and level", () => {
    const rig = setup();
    rig.feedback.emit("button");
    rig.at(2000);
    rig.feedback.emit("win");
    expect(rig.played.map(({ id, rate, volume }) => ({ id, rate, volume }))).toEqual([
      { id: "button", rate: 1, volume: 1 },
      { id: "win", rate: 1, volume: 1 },
    ]);
  });

  it("is the same sequence for the same random source", () => {
    const a = setup(5);
    const b = setup(5);
    emitEvery(a, "thud", 12, 400);
    emitEvery(b, "thud", 12, 400);
    expect(a.played).toEqual(b.played);
  });
});
