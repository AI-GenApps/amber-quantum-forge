import { describe, expect, it } from "vitest";
import { createFeedback, FEEDBACK_EVENTS, type FeedbackEvent } from "../src/feedback/feedback";
import { realTiming } from "../src/services/timing";

const rig = () => {
  const played: string[] = [];
  const buzzed: string[] = [];
  const feedback = createFeedback({
    audio: {
      play: (id: string) => {
        played.push(id);
        return true;
      },
    },
    haptics: {
      impact: (style) => void buzzed.push(`impact:${style}`),
      notify: (kind) => void buzzed.push(`notify:${kind}`),
      selection: () => void buzzed.push("selection"),
    },
    pulse: (run) => run(),
  });
  return { feedback, played, buzzed };
};

describe("feedback bus", () => {
  it("plays a sound id for every event", () => {
    const { feedback, played } = rig();
    for (const event of FEEDBACK_EVENTS) feedback.emit(event);
    expect(played).toEqual([...FEEDBACK_EVENTS]);
  });

  it("maps events to haptics", () => {
    const { feedback, buzzed } = rig();
    feedback.emit("select");
    feedback.emit("capture");
    feedback.emit("check");
    feedback.emit("win");
    feedback.emit("lose");
    feedback.emit("illegal");
    feedback.emit("move");
    expect(buzzed).toEqual([
      "selection",
      "impact:medium",
      "impact:heavy",
      "impact:heavy",
      "notify:success",
      "notify:error",
      "notify:warning",
      "impact:light",
    ]);
  });

  it("notifies subscribers until they unsubscribe", () => {
    const { feedback } = rig();
    const seen: FeedbackEvent[] = [];
    const off = feedback.subscribe((event) => void seen.push(event));
    feedback.emit("move");
    off();
    feedback.emit("capture");
    expect(seen).toEqual(["move"]);
  });
});

describe("real timing", () => {
  it("scales the AI delay from 300 to 900 milliseconds across strengths", () => {
    const timing = realTiming();
    expect(timing.aiDelayMs(600)).toBe(300);
    expect(timing.aiDelayMs(2000)).toBe(900);
    expect(timing.aiDelayMs(1300)).toBe(600);
    expect(timing.aiDelayMs(100)).toBe(300);
    expect(timing.aiDelayMs(5000)).toBe(900);
  });

  it("waits for real time and reads the clock", async () => {
    const timing = realTiming();
    const before = timing.nowMs();
    await timing.wait(5);
    expect(timing.nowMs()).toBeGreaterThanOrEqual(before);
  });
});
