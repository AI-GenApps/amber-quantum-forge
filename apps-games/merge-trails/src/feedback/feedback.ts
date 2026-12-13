import type { AudioManager, Haptics } from "@web-games/kit";
import { SOUND_IDS, type SoundId, synthUrl } from "../audio/synth";

export type FeedbackEvent =
  | { readonly type: "slide" }
  | { readonly type: "merge"; readonly tier: number }
  | { readonly type: "ice" }
  | { readonly type: "lock" }
  | { readonly type: "button" }
  | { readonly type: "undo" }
  | { readonly type: "star" }
  | { readonly type: "win" }
  | { readonly type: "lose" };

export interface Feedback {
  emit(event: FeedbackEvent): void;
  /** Loads every sound; safe to call without audio. */
  preload(): Promise<void>;
}

export interface FeedbackDeps {
  readonly audio: Pick<AudioManager, "play" | "load">;
  readonly haptics: Pick<Haptics, "impact" | "notify">;
}

/** Plays a tier-scaled pitch: higher tiers ring higher, up to an octave. */
export const mergeRate = (tier: number): number => 0.8 + Math.min(Math.max(tier, 1), 12) * 0.05;

/**
 * The one place that turns a game event into sound and touch. Screens emit events; they never
 * call audio or haptics themselves (see test/architecture.test.ts).
 */
export const createFeedback = (deps: FeedbackDeps): Feedback => ({
  emit(event) {
    const { audio, haptics } = deps;
    switch (event.type) {
      case "merge":
        audio.play("merge", { rate: mergeRate(event.tier) });
        haptics.impact(event.tier >= 6 ? "medium" : "light");
        break;
      case "ice":
        audio.play("ice");
        haptics.impact("light");
        break;
      case "lock":
        audio.play("lock");
        haptics.impact("heavy");
        break;
      case "win":
        audio.play("win");
        haptics.notify("success");
        break;
      case "lose":
        audio.play("lose");
        haptics.notify("warning");
        break;
      default:
        audio.play(event.type);
    }
  },
  async preload() {
    await Promise.all(SOUND_IDS.map((id: SoundId) => deps.audio.load(id, synthUrl(id))));
  },
});
