import { describe, expect, it } from "vitest";
import { installSounds, renderNotes, SAMPLE_RATE, SOUND_NOTES } from "../src/audio/synth";
import { createFeedback, mergeRate } from "../src/feedback/feedback";
import { FEEDBACK_IDS } from "./helpers/ids";

describe("synthesised sounds", () => {
  it("has a sound for every feedback event", () => {
    expect(Object.keys(SOUND_NOTES).sort()).toEqual([...FEEDBACK_IDS].sort());
  });

  it("renders audible, bounded, finite samples", () => {
    for (const [id, notes] of Object.entries(SOUND_NOTES)) {
      const samples = renderNotes(notes);
      expect(samples.length, id).toBeGreaterThan(SAMPLE_RATE * 0.03);
      expect(samples.length, id).toBeLessThan(SAMPLE_RATE * 2);
      let peak = 0;
      for (const value of samples) {
        expect(Number.isFinite(value)).toBe(true);
        peak = Math.max(peak, Math.abs(value));
      }
      expect(peak, id).toBeGreaterThan(0.05);
      expect(peak, id).toBeLessThanOrEqual(1);
    }
  });

  it("registers one buffer per sound, and none where AudioBuffer is missing", () => {
    const added: string[] = [];
    const made = installSounds({ addBuffer: (id) => void added.push(id) }, (samples) => ({
      samples,
    }));
    expect(made).toBe(FEEDBACK_IDS.length);
    expect(added.sort()).toEqual([...FEEDBACK_IDS].sort());
    expect(installSounds({ addBuffer: () => undefined })).toBe(0);
  });
});

describe("feedback", () => {
  const harness = () => {
    const plays: Array<{ id: string; options: { volume?: number; rate?: number } | undefined }> =
      [];
    const impacts: string[] = [];
    const notes: string[] = [];
    const feedback = createFeedback({
      audio: {
        play: (id, options) => {
          plays.push({ id, options });
          return true;
        },
      },
      haptics: {
        impact: (style) => void impacts.push(style ?? "light"),
        notify: (kind) => void notes.push(kind),
      },
    });
    return { feedback, plays, impacts, notes };
  };

  it("pitches merges up the ladder and buzzes on every merge", () => {
    const { feedback, plays, impacts } = harness();
    feedback.emit("merge", 2);
    feedback.emit("merge", 9);
    expect(plays[0]?.options?.rate).toBeLessThan(plays[1]?.options?.rate ?? 0);
    expect(mergeRate(1)).toBeLessThan(mergeRate(14));
    expect(impacts).toEqual(["light", "medium"]);
  });

  it("celebrates the queen and mourns the end with the notification haptics", () => {
    const { feedback, notes } = harness();
    feedback.emit("win");
    feedback.emit("gameover");
    expect(notes).toEqual(["success", "warning"]);
  });

  it("does not buzz on a plain slide", () => {
    const { feedback, impacts, notes } = harness();
    feedback.emit("slide");
    expect(impacts).toEqual([]);
    expect(notes).toEqual([]);
  });
});
