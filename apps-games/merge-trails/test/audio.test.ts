import { describe, expect, it } from "vitest";
import { SOUND_IDS, synthFetch, synthSamples, synthUrl, synthWav } from "../src/audio/synth";
import { createFeedback, mergeRate } from "../src/feedback/feedback";

describe("synthesised sound", () => {
  it("builds a valid WAV for every sound, the same bytes every time", () => {
    for (const id of SOUND_IDS) {
      const wav = synthWav(id);
      const view = new DataView(wav);
      const text = (at: number) => String.fromCharCode(...new Uint8Array(wav, at, 4));
      expect(text(0)).toBe("RIFF");
      expect(text(8)).toBe("WAVE");
      expect(view.getUint32(40, true)).toBe(wav.byteLength - 44);
      expect(wav.byteLength).toBeLessThan(60_000);
      const samples = synthSamples(id);
      expect(samples.some((sample) => Math.abs(sample) > 0.05)).toBe(true);
      expect(samples.every((sample) => Math.abs(sample) <= 1)).toBe(true);
      expect(new Uint8Array(synthWav(id))).toEqual(new Uint8Array(wav));
    }
  });

  it("serves synth: urls to the audio manager without any network", async () => {
    expect((await synthFetch(synthUrl("merge"))).byteLength).toBeGreaterThan(1000);
    await expect(synthFetch("https://example.invalid/x.wav")).rejects.toThrow();
  });
});

describe("feedback bus", () => {
  it("plays sounds and touch for events, higher tiers ring higher", () => {
    const played: Array<[string, unknown]> = [];
    const touched: string[] = [];
    const feedback = createFeedback({
      audio: {
        play: (id, options) => {
          played.push([id, options]);
          return true;
        },
        load: async () => true,
      },
      haptics: {
        impact: (style) => void touched.push(`impact:${style}`),
        notify: (kind) => void touched.push(`notify:${kind}`),
      },
    });
    feedback.emit({ type: "merge", tier: 2 });
    feedback.emit({ type: "merge", tier: 9 });
    feedback.emit({ type: "slide" });
    feedback.emit({ type: "win" });
    feedback.emit({ type: "lose" });
    expect(played.map(([id]) => id)).toEqual(["merge", "merge", "slide", "win", "lose"]);
    expect(touched).toEqual(["impact:light", "impact:medium", "notify:success", "notify:warning"]);
    expect(mergeRate(9)).toBeGreaterThan(mergeRate(2));
  });
});
