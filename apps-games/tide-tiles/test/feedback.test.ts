import { describe, expect, it, vi } from "vitest";
import { FEEDBACK_EVENTS } from "../src/feedback/events";
import { createFeedback, HAPTIC_PLAN } from "../src/feedback/feedback";
import { createSynth, TONES } from "../src/feedback/synth";

describe("feedback", () => {
  it("has a sound and a haptic plan for every event", () => {
    for (const event of FEEDBACK_EVENTS) {
      expect(TONES[event].length, event).toBeGreaterThan(0);
      expect(event in HAPTIC_PLAN, event).toBe(true);
    }
  });

  it("buzzes on merges (harder for a big one), tide changes and the end", () => {
    const impact = vi.fn();
    const notify = vi.fn();
    const feedback = createFeedback({ synth: { play: vi.fn() }, haptics: { impact, notify } });
    feedback.emit("merge");
    feedback.emit("bigMerge");
    feedback.emit("tideRise");
    feedback.emit("gameOver");
    feedback.emit("move");
    expect(impact.mock.calls).toEqual([["light"], ["medium"]]);
    expect(notify.mock.calls).toEqual([["warning"], ["error"]]);
  });

  it("plays the sound and tells listeners", () => {
    const play = vi.fn();
    const seen: string[] = [];
    const feedback = createFeedback({
      synth: { play },
      haptics: { impact: vi.fn(), notify: vi.fn() },
    });
    feedback.subscribe((event) => seen.push(event));
    feedback.emit("win");
    expect(play).toHaveBeenCalledWith("win");
    expect(seen).toEqual(["win"]);
  });
});

const fakeAudio = () => {
  const oscillators: Array<{ start: ReturnType<typeof vi.fn> }> = [];
  const param = () => ({ setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() });
  const context = {
    state: "suspended",
    currentTime: 0,
    destination: {},
    resume: vi.fn(async () => undefined),
    suspend: vi.fn(async () => undefined),
    createGain: () => ({ gain: param(), connect: vi.fn() }),
    createOscillator: () => {
      const osc = { type: "", frequency: param(), connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
      oscillators.push(osc);
      return osc;
    },
  };
  return { context: context as unknown as AudioContext, oscillators, raw: context };
};

describe("synth", () => {
  it("plays one oscillator per tone, and wakes a suspended context", () => {
    const audio = fakeAudio();
    const synth = createSynth(() => audio.context);
    synth.play("bigMerge");
    expect(audio.oscillators).toHaveLength(TONES.bigMerge.length);
    expect(audio.raw.resume).toHaveBeenCalled();
  });

  it("is silent when sound is off and never creates a context for it", () => {
    const create = vi.fn(() => null);
    const synth = createSynth(create);
    synth.setEnabled(false);
    synth.play("merge");
    expect(create).not.toHaveBeenCalled();
  });

  it("copes with no audio support and with a failing audio stack", () => {
    expect(() => createSynth(() => null).play("merge")).not.toThrow();
    const broken = createSynth(() => {
      throw new Error("no audio");
    });
    expect(() => broken.play("merge")).not.toThrow();
    const audio = fakeAudio();
    audio.raw.createGain = () => {
      throw new Error("boom");
    };
    expect(() => createSynth(() => audio.context).play("merge")).not.toThrow();
  });
});
