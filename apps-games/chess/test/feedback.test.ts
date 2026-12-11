import { createAudioManager, createFakeAudioContext, createHaptics } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { SOUNDS } from "../src/audio/sounds";
import { createFeedback, FEEDBACK_EVENTS, type FeedbackEvent } from "../src/feedback/feedback";
import { HAPTIC_PLAN } from "../src/feedback/haptics";
import { realTiming } from "../src/services/timing";

const rig = () => {
  const played: Array<{ id: string; volume: number | undefined }> = [];
  const buzzed: string[] = [];
  const feedback = createFeedback({
    audio: {
      play: (id: string, options) => {
        played.push({ id, volume: options?.volume });
        return true;
      },
    },
    haptics: {
      impact: (style) => void buzzed.push(`impact:${style}`),
      notify: (kind) => void buzzed.push(`notify:${kind}`),
    },
    pulse: (run) => run(),
  });
  return { feedback, played, buzzed };
};

const EXPECTED: Record<FeedbackEvent, string[]> = {
  select: ["impact:light"],
  move: ["impact:light"],
  capture: ["impact:medium"],
  check: ["impact:heavy", "impact:heavy"],
  castle: ["impact:light"],
  promote: ["impact:light"],
  illegal: ["notify:warning"],
  button: [],
  sheet: [],
  win: ["notify:success"],
  lose: ["notify:error"],
  draw: [],
  "puzzle-solved": ["notify:success"],
  "puzzle-wrong": ["notify:warning"],
  star: [],
  unlock: ["notify:success"],
};

describe("feedback bus", () => {
  it("covers the sixteen planned events", () => {
    expect([...FEEDBACK_EVENTS].sort()).toEqual(Object.keys(EXPECTED).sort());
    expect(Object.keys(SOUNDS).sort()).toEqual([...FEEDBACK_EVENTS].sort());
    expect(Object.keys(HAPTIC_PLAN).sort()).toEqual([...FEEDBACK_EVENTS].sort());
  });

  for (const event of FEEDBACK_EVENTS) {
    it(`plays exactly one sound and the planned haptics once for ${event}`, () => {
      const { feedback, played, buzzed } = rig();
      feedback.emit(event);
      expect(played).toEqual([{ id: event, volume: SOUNDS[event].volume }]);
      expect(buzzed).toEqual(EXPECTED[event]);
    });
  }

  it("pulses a check twice, spaced by the double pulse timer", () => {
    const delays: Array<() => void> = [];
    const buzzed: string[] = [];
    const feedback = createFeedback({
      audio: { play: () => true },
      haptics: {
        impact: (style = "light") => void buzzed.push(style),
        notify: (kind) => void buzzed.push(kind),
      },
      pulse: (run) => void delays.push(run),
    });
    feedback.emit("check");
    expect(buzzed).toEqual(["heavy"]);
    for (const run of delays) run();
    expect(buzzed).toEqual(["heavy", "heavy"]);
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

describe("feedback against the real kit managers", () => {
  const live = async (settings: { sound: boolean; haptics: boolean }) => {
    const context = createFakeAudioContext();
    const audio = createAudioManager({ createContext: () => context });
    const buzzed: string[] = [];
    const haptics = createHaptics({
      driver: {
        name: "recording",
        impact: (style) => void buzzed.push(`impact:${style}`),
        notification: (kind) => void buzzed.push(`notify:${kind}`),
        selection: () => void buzzed.push("selection"),
      },
    });
    for (const event of FEEDBACK_EVENTS) audio.addBuffer(event, {});
    await audio.unlock();
    audio.syncSettings({ sound: settings.sound, music: true });
    haptics.syncSettings({ haptics: settings.haptics });
    const feedback = createFeedback({ audio, haptics, pulse: (run) => run() });
    return { feedback, context, buzzed };
  };

  it("starts one voice and one haptic when enabled", async () => {
    const { feedback, context, buzzed } = await live({ sound: true, haptics: true });
    feedback.emit("capture");
    expect(context.sources.length).toBe(1);
    expect(buzzed).toEqual(["impact:medium"]);
  });

  it("is silent when sound and haptics are switched off", async () => {
    const { feedback, context, buzzed } = await live({ sound: false, haptics: false });
    for (const event of FEEDBACK_EVENTS) feedback.emit(event);
    expect(context.sources.length).toBe(0);
    expect(buzzed).toEqual([]);
  });

  it("mutes only the channel that is off", async () => {
    const soundOnly = await live({ sound: true, haptics: false });
    soundOnly.feedback.emit("win");
    expect(soundOnly.context.sources.length).toBe(1);
    expect(soundOnly.buzzed).toEqual([]);
    const hapticsOnly = await live({ sound: false, haptics: true });
    hapticsOnly.feedback.emit("win");
    expect(hapticsOnly.context.sources.length).toBe(0);
    expect(hapticsOnly.buzzed).toEqual(["notify:success"]);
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
